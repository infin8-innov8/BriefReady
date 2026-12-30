"""URL configuration for the BriefReady project."""

from django.contrib import admin
from django.urls import path

from . import views

urlpatterns = [
    path('', views.home, name='home'),
    path('admin/', admin.site.urls),
    path('api/health/', views.health_check, name='health_check'),
    path('health', views.health_check, name='health'),
    path('health/', views.health_check, name='health_slash'),
    path('v1/models', views.models_list, name='models_list'),
    path('v1/models/', views.models_list, name='models_list_slash'),
    path('api/auth/register/', views.register, name='register'),
    path('api/auth/login/', views.login, name='login'),
    path('api/auth/me/', views.me, name='me'),
    path('api/auth/verify-otp/', views.verify_email_otp, name='verify_email_otp'),
    path('api/auth/resend-otp/', views.resend_otp, name='resend_otp'),
    path('api/auth/logout/', views.logout, name='logout'),
    path('api/saved-requests/', views.saved_requests, name='saved_requests'),
    path('api/saved-analyses/', views.saved_analyses, name='saved_analyses'),
    path('api/chats/', views.chats, name='chats'),
    path('api/chats/<uuid:session_id>/', views.chat_detail, name='chat_detail'),
    path('api/review-sessions/<uuid:session_id>/', views.review_session, name='review_session'),
    path('api/client-reviews/', views.client_reviews, name='client_reviews'),
    path('api/client-reviews/<str:token>/', views.client_review_detail, name='client_review_detail'),
    path(
        'api/client-reviews/<str:token>/submit/',
        views.client_review_submit,
        name='client_review_submit',
    ),
    path('api/analyze/', views.analyze_request, name='analyze_request'),
    path('api/analyze/<str:task_id>/', views.analyze_status, name='analyze_status'),
]
