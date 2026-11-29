import logging

from django.contrib.auth import password_validation
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from ..serializers import (
    ProfileUpdateSerializer,
    UserPublicSerializer,
    UserSerializer,
    UserUpdateSerializer,
)

logger = logging.getLogger(__name__)


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'auth'


class ThrottledTokenObtainPairView(TokenObtainPairView):
    throttle_scope = 'auth'


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            refresh_token = request.data.get('refresh')
            if refresh_token:
                from rest_framework_simplejwt.tokens import RefreshToken

                token = RefreshToken(refresh_token)
                token.blacklist()
        except Exception:
            logger.exception('Logout blacklist failed')
        return Response(status=status.HTTP_205_RESET_CONTENT)


class UserDetailView(generics.RetrieveUpdateAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return UserUpdateSerializer
        return UserSerializer

    def get_object(self):
        return self.request.user

    def retrieve(self, request, *args, **kwargs):
        user = request.user
        data = UserPublicSerializer(user, context={'request': request}).data
        data['email'] = user.email
        return Response(data)


class ChangePasswordView(APIView):
    """Зміна пароля: потрібен поточний пароль."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = 'auth'

    def post(self, request):
        current = request.data.get('current_password', '')
        new_password = request.data.get('new_password', '')
        if not request.user.check_password(current):
            return Response(
                {'current_password': ['Невірний поточний пароль.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            password_validation.validate_password(new_password, request.user)
        except DjangoValidationError as e:
            return Response(
                {'new_password': list(e.messages)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        request.user.set_password(new_password)
        request.user.save()
        return Response({'detail': 'Пароль змінено.'})


class DeleteAccountView(APIView):
    """Видалення акаунта: потрібен поточний пароль. Світи власника видаляються каскадом."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = 'auth'

    def post(self, request):
        current = request.data.get('current_password', '')
        confirm = (request.data.get('confirm') or '').strip().lower()
        if not request.user.check_password(current):
            return Response(
                {'current_password': ['Невірний поточний пароль.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if confirm != request.user.username.lower():
            return Response(
                {'confirm': ['Введіть своє імʼя користувача для підтвердження.']},
                status=status.HTTP_400_BAD_REQUEST,
            )
        username = request.user.username
        request.user.delete()
        return Response({'detail': f'Акаунт «{username}» видалено.'})


class ProfileUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def patch(self, request):
        serializer = ProfileUpdateSerializer(
            data=request.data,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.update(request.user, serializer.validated_data)

        user = User.objects.filter(pk=request.user.pk).first() or request.user
        data = UserPublicSerializer(user, context={'request': request}).data
        data['email'] = user.email
        return Response(data)
