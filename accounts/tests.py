from rest_framework.test import APITestCase


class AuthTests(APITestCase):
    def signup(self, **overrides):
        data = {"username": "newuser", "password": "Str0ng-pass-123", "role": "student"}
        data.update(overrides)
        return self.client.post("/api/accounts/signup/", data, format="json")

    def test_signup_then_login_returns_role(self):
        self.assertEqual(self.signup(role="recruiter").status_code, 201)
        res = self.client.post(
            "/api/accounts/token/",
            {"username": "newuser", "password": "Str0ng-pass-123"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["role"], "recruiter")
        self.assertIn("access", res.data)
        self.assertIn("refresh", res.data)

    def test_weak_password_rejected(self):
        res = self.signup(password="12345678")
        self.assertEqual(res.status_code, 400)
        self.assertIn("error", res.data)

    def test_duplicate_username_rejected_case_insensitive(self):
        self.signup()
        self.assertEqual(self.signup(username="NewUser").status_code, 400)

    def test_invalid_role_rejected(self):
        self.assertEqual(self.signup(role="admin").status_code, 400)

    def test_wrong_password_is_401(self):
        self.signup()
        res = self.client.post(
            "/api/accounts/token/", {"username": "newuser", "password": "nope"}, format="json"
        )
        self.assertEqual(res.status_code, 401)

    def test_profile_flow(self):
        self.signup()
        token = self.client.post(
            "/api/accounts/token/",
            {"username": "newuser", "password": "Str0ng-pass-123"},
            format="json",
        ).data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

        self.assertEqual(self.client.get("/api/accounts/profile/").status_code, 404)

        body = {"college": "ABC", "course": "BTech", "skills": "Python ,  react,,", "graduation_year": 2026}
        self.assertEqual(self.client.post("/api/accounts/profile/create/", body, format="json").status_code, 200)
        # saving twice no longer crashes
        self.assertEqual(self.client.post("/api/accounts/profile/create/", body, format="json").status_code, 200)

        res = self.client.get("/api/accounts/profile/")
        self.assertEqual(res.data["skills"], "Python, react")

    def test_old_login_endpoint_is_gone(self):
        res = self.client.post("/api/accounts/login/", {}, format="json")
        self.assertEqual(res.status_code, 404)
