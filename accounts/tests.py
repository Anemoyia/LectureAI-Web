from django.contrib.auth.models import User
from rest_framework.test import APITestCase


class AuthApiTests(APITestCase):
    def test_register_login_me_logout(self):
        data = {"username": "ola", "password": "MojeHaslo2026!"}

        self.assertEqual(self.client.post("/api/auth/register/", data).status_code, 201)
        self.assertEqual(self.client.post("/api/auth/login/", data).status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me/").json()["username"], "ola")
        self.assertEqual(self.client.post("/api/auth/logout/").status_code, 204)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 403)

    def test_weak_password_rejected(self):
        response = self.client.post("/api/auth/register/", {"username": "ola", "password": "123"})
        self.assertEqual(response.status_code, 400)

    def test_wrong_password_and_missing_password(self):
        User.objects.create_user("ola", password="MojeHaslo2026!")
        response = self.client.post("/api/auth/login/", {"username": "ola", "password": "zle"})
        self.assertEqual(response.status_code, 401)
        response = self.client.post("/api/auth/login/", {"username": "ola"})
        self.assertEqual(response.status_code, 400)


class PageTests(APITestCase):
    PAGES = ["/subjects/", "/tasks/", "/tasks/1/", "/sessions/", "/goals/", "/calendar/", "/dashboard/", "/analytics/"]

    def test_pages_require_login(self):
        for page in self.PAGES:
            self.assertRedirects(self.client.get(page), f"/login/?next={page}")
        for page in ["/", "/login/"]:
            self.assertEqual(self.client.get(page).status_code, 200)

    def test_pages_open_after_login(self):
        self.client.force_login(User.objects.create_user("ola", password="MojeHaslo2026!"))
        for page in ["/", *self.PAGES]:
            self.assertContains(self.client.get(page), "ola")
