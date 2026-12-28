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
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from django.views.generic import TemplateView

urlpatterns = [
    path('admin/', admin.site.urls),
    path("api/", include("study.urls")),
    path("api-auth/", include("rest_framework.urls")),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/auth/", include("accounts.urls")),
    path("", TemplateView.as_view(template_name="index.html")),
    path("login/", TemplateView.as_view(template_name="login.html")),
    path("subjects/", TemplateView.as_view(template_name="subjects.html")),
    path("tasks/", TemplateView.as_view(template_name="tasks.html")),
    path("tasks/<int:task_id>/", TemplateView.as_view(template_name="task_detail.html")),
    path("sessions/", TemplateView.as_view(template_name="sessions.html")),
    path("goals/", TemplateView.as_view(template_name="goals.html")),
    path("calendar/", TemplateView.as_view(template_name="calendar.html")),
    path("dashboard/", TemplateView.as_view(template_name="dashboard.html")),
    path("analytics/", TemplateView.as_view(template_name="analytics.html")),
]
