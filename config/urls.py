"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.contrib.auth.decorators import login_required
from django.urls import include, path
from django.views.generic import TemplateView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView


def page(template_name):
    """Strona dla zalogowanych. Pozostali trafiają na /login/, a po zalogowaniu wracają."""
    return login_required(TemplateView.as_view(template_name=template_name))


urlpatterns = [
    path('admin/', admin.site.urls),
    path("api/", include("study.urls")),
    path("api-auth/", include("rest_framework.urls")),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/auth/", include("accounts.urls")),
    path("", TemplateView.as_view(template_name="index.html")),
    path("login/", TemplateView.as_view(template_name="login.html")),
    path("subjects/", page("subjects.html")),
    path("tasks/", page("tasks.html")),
    path("tasks/<int:task_id>/", page("task_detail.html")),
    path("sessions/", page("sessions.html")),
    path("goals/", page("goals.html")),
    path("calendar/", page("calendar.html")),
    path("dashboard/", page("dashboard.html")),
    path("analytics/", page("analytics.html")),
]
