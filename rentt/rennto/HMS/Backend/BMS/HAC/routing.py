from django.urls import re_path
from . import consumers

websocket_urlpatterns = [
    re_path(r'ws/notifications/(?P<user_email>[^/]+)?/?$', consumers.NotificationConsumer.as_asgi()),
    re_path(r'ws/owner-status/(?P<email>[^/]+)/$', consumers.OwnerStatusConsumer.as_asgi()),
]
