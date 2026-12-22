import logging

from django.contrib.auth import password_validation
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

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


class ThrottledTokenRefreshView(TokenRefreshView):
    """Окрема квота: оновлення токена не має спалювати загальний ліміт anon."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'token_refresh'


class HealthView(APIView):
    """Health-check для хостингу: без авторизації, квот і запитів до БД."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = []

    def get(self, request):
        return Response({'status': 'ok'})


def revoke_refresh_tokens(user):
    """Завершує всі сесії користувача: refresh-токени потрапляють у blacklist."""
    tokens = OutstandingToken.objects.filter(user=user, blacklistedtoken__isnull=True)
    BlacklistedToken.objects.bulk_create(
        [BlacklistedToken(token=token) for token in tokens], ignore_conflicts=True
    )


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        try:
            refresh_token = request.data.get('refresh')
            if refresh_token:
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
    """Зміна пароля: завершує інші сесії й повертає нову пару токенів."""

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
        revoke_refresh_tokens(request.user)
        refresh = RefreshToken.for_user(request.user)
        return Response({
            'detail': 'Пароль змінено.',
            'access': str(refresh.access_token),
            'refresh': str(refresh),
        })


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
