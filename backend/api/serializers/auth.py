from django.contrib.auth import password_validation
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from ..models import UserProfile
from .common import USERNAME_RE, validate_image_file


class CustomTokenObtainSerializer(TokenObtainPairSerializer):
    email = serializers.EmailField()

    class Meta:
        model = User
        fields = ('email', 'password')

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if 'username' in self.fields:
            del self.fields['username']

    def validate(self, attrs):
        email = attrs.pop('email', '').strip().lower()
        # filter().first() замість get(): email не unique на рівні БД
        # у старих інсталяцій, дублікат не має давати 500.
        user = User.objects.filter(email__iexact=email).order_by('id').first()
        if user is None:
            raise AuthenticationFailed('Невірна електронна пошта або пароль')
        attrs['username'] = user.username
        return super().validate(attrs)


class UserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'password')
        extra_kwargs = {
            'email': {'required': True},
            'password': {'write_only': True},
        }

    def validate_username(self, value):
        value = value.strip().lower()
        if not USERNAME_RE.match(value):
            raise serializers.ValidationError('Допустимі символи: букви, цифри, @ . + - _')
        if len(value) < 3:
            raise serializers.ValidationError('Мінімальна довжина — 3 символи')
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('Користувач з таким іменем вже існує')
        return value

    def validate_email(self, value):
        value = value.strip().lower()
        if not value:
            raise serializers.ValidationError("Email є обов'язковим")
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('Користувач з таким email вже існує')
        return value

    def validate_password(self, value):
        try:
            password_validation.validate_password(value)
        except DjangoValidationError as e:
            raise serializers.ValidationError(list(e.messages))
        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if 'username' in attrs:
            attrs['username'] = attrs['username'].strip().lower()
        if 'email' in attrs:
            attrs['email'] = attrs['email'].strip().lower()
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            password=validated_data['password'],
        )


class UserUpdateSerializer(serializers.ModelSerializer):
    current_password = serializers.CharField(write_only=True, required=True)
    new_password = serializers.CharField(write_only=True, min_length=8, required=False)

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'current_password', 'new_password')

    def validate_current_password(self, value):
        if not self.instance.check_password(value):
            raise serializers.ValidationError('Невірний поточний пароль')
        return value

    def validate_new_password(self, value):
        if value:
            try:
                password_validation.validate_password(value, self.instance)
            except DjangoValidationError as e:
                raise serializers.ValidationError(list(e.messages))
        return value

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError('Користувач з таким email вже існує')
        return value

    def validate_username(self, value):
        value = value.strip().lower()
        if not USERNAME_RE.match(value):
            raise serializers.ValidationError('Допустимі символи: букви, цифри, @ . + - _')
        if len(value) < 3:
            raise serializers.ValidationError('Мінімальна довжина — 3 символи')
        if User.objects.filter(username__iexact=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError('Користувач з таким іменем вже існує')
        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if 'username' in attrs:
            attrs['username'] = attrs['username'].strip().lower()
        if 'email' in attrs:
            attrs['email'] = attrs['email'].strip().lower()
        return attrs

    def update(self, instance, validated_data):
        validated_data.pop('current_password', None)
        new_password = validated_data.pop('new_password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if new_password:
            instance.set_password(new_password)
        instance.save()
        return instance


class ProfileUpdateSerializer(serializers.Serializer):
    username = serializers.CharField(required=False, max_length=150)
    display_name = serializers.CharField(required=False, max_length=100, allow_blank=True)
    bio = serializers.CharField(required=False, max_length=500, allow_blank=True)
    avatar = serializers.ImageField(required=False, validators=[validate_image_file])
    avatar_clear = serializers.BooleanField(required=False)
    cover = serializers.ImageField(required=False, validators=[validate_image_file])
    cover_clear = serializers.BooleanField(required=False)

    def validate_username(self, value):
        value = value.strip().lower()
        if not USERNAME_RE.match(value):
            raise serializers.ValidationError('Допустимі символи: букви, цифри, @ . + - _')
        if len(value) < 3:
            raise serializers.ValidationError('Мінімальна довжина — 3 символи')
        user = self.context['request'].user
        if User.objects.filter(username__iexact=value).exclude(pk=user.pk).exists():
            raise serializers.ValidationError("Це ім'я користувача вже зайняте")
        return value

    def update(self, instance, validated_data):
        username = validated_data.get('username')
        if username:
            instance.username = username
            instance.save()

        profile, _ = UserProfile.objects.get_or_create(user=instance)
        old_avatar_name = profile.avatar.name if profile.avatar else None
        old_avatar_storage = profile.avatar.storage if profile.avatar else None
        old_cover_name = profile.cover.name if profile.cover else None
        old_cover_storage = profile.cover.storage if profile.cover else None

        if 'display_name' in validated_data:
            profile.display_name = validated_data['display_name']
        if 'bio' in validated_data:
            profile.bio = validated_data['bio']
        if validated_data.pop('avatar_clear', False):
            profile.avatar = None
        if 'avatar' in validated_data:
            profile.avatar = validated_data['avatar']
        if validated_data.pop('cover_clear', False):
            profile.cover = None
        if 'cover' in validated_data:
            profile.cover = validated_data['cover']
        profile.save()

        new_avatar_name = profile.avatar.name if profile.avatar else None
        if old_avatar_name and old_avatar_name != new_avatar_name:
            try:
                old_avatar_storage.delete(old_avatar_name)
            except OSError:
                pass
        new_cover_name = profile.cover.name if profile.cover else None
        if old_cover_name and old_cover_name != new_cover_name:
            try:
                old_cover_storage.delete(old_cover_name)
            except OSError:
                pass

        return instance
