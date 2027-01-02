from django.urls import path

from . import views

app_name = 'calendar_app'

urlpatterns = [
    path('calendars/', views.calendars, name='calendars'),
    path('calendars/<uuid:pk>/', views.calendar_detail, name='calendar-detail'),
    path('calendars/<uuid:pk>/trash/', views.calendar_trash, name='calendar-trash'),
    path('calendars/<uuid:pk>/restore/', views.calendar_restore, name='calendar-restore'),
    path(
        'calendars/<uuid:calendar_pk>/members/',
        views.calendar_members,
        name='calendar-members',
    ),
    path(
        'calendars/<uuid:calendar_pk>/members/<uuid:pk>/',
        views.calendar_member_detail,
        name='calendar-member-detail',
    ),
    path('events/', views.events, name='events'),
    path('events/enhance-notes/', views.enhance_event_notes, name='event-enhance-notes'),
    path('events/<uuid:pk>/', views.event_detail, name='event-detail'),
    path('invitations/', views.pending_invitations, name='invitations'),
    path('invitations/<str:token>/', views.invitation_detail, name='invitation-detail'),
    path('invitations/<str:token>/accept/', views.invitation_accept, name='invitation-accept'),
    path('invitations/<str:token>/decline/', views.invitation_decline, name='invitation-decline'),
]
