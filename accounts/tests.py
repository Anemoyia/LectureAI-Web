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