from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from .models import Vehicle


User = get_user_model()


class AdminUserManagementAPITests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            username='admin_manager',
            email='admin@example.com',
            password='ExistingAdminPassword-2026!',
        )
        self.staff = User.objects.create_user(
            username='staff_member',
            email='staff@example.com',
            password='ExistingStaffPassword-2026!',
            is_staff=True,
        )
        self.customer = User.objects.create_user(
            username='customer_member',
            email='customer@example.com',
            password='ExistingCustomerPassword-2026!',
        )
        self.inactive_customer = User.objects.create_user(
            username='inactive_customer',
            email='inactive@example.com',
            password='ExistingInactivePassword-2026!',
            is_active=False,
        )
        self.url = reverse('api_admin_users')
        self.client.force_authenticate(user=self.admin)

    def test_user_list_includes_role_counts_and_supports_filters(self):
        response = self.client.get(self.url, {'role': 'customer', 'status': 'active'})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['counts'], {
            'total': 4,
            'active': 3,
            'inactive': 1,
            'customers': 2,
            'staff': 1,
            'admins': 1,
        })
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['username'], 'customer_member')
        self.assertNotIn('password', response.data['results'][0])

    def test_create_staff_account_and_reject_admin_role(self):
        response = self.client.post(self.url, {
            'username': 'new_staff',
            'email': 'new-staff@example.com',
            'first_name': 'New',
            'last_name': 'Staff',
            'password': 'Strong-Unique-Staff-2026!',
            'role': 'staff',
        }, format='json')

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        created_user = User.objects.get(username='new_staff')
        self.assertTrue(created_user.is_staff)
        self.assertFalse(created_user.is_superuser)
        self.assertEqual(response.data['role'], 'staff')
        self.assertNotIn('password', response.data)

        invalid_response = self.client.post(self.url, {
            'username': 'new_admin',
            'email': 'new-admin@example.com',
            'password': 'Strong-Unique-Admin-2026!',
            'role': 'admin',
        }, format='json')
        self.assertEqual(invalid_response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(username='new_admin').exists())

    def test_account_creation_validates_username_and_password(self):
        invalid_username = self.client.post(self.url, {
            'username': 'not a valid username',
            'email': 'invalid-username@example.com',
            'password': 'Strong-Unique-Password-2026!',
            'role': 'customer',
        }, format='json')
        self.assertEqual(invalid_username.status_code, status.HTTP_400_BAD_REQUEST)

        similar_password = self.client.post(self.url, {
            'username': 'similar_password_user',
            'email': 'similar-password@example.com',
            'last_name': 'SensibleSurname',
            'password': 'SensibleSurname',
            'role': 'customer',
        }, format='json')
        self.assertEqual(similar_password.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(username='similar_password_user').exists())

    def test_staff_cannot_access_account_management(self):
        self.client.force_authenticate(user=self.staff)
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_role_assignment_and_deactivation_preserve_account_data(self):
        token = Token.objects.create(user=self.customer)
        vehicle = Vehicle.objects.create(
            user=self.customer,
            license_plate='TN01AB1234',
        )
        detail_url = reverse('api_admin_user_detail', kwargs={'pk': self.customer.pk})

        role_response = self.client.patch(detail_url, {'role': 'staff'}, format='json')
        self.assertEqual(role_response.status_code, status.HTTP_200_OK)
        self.customer.refresh_from_db()
        self.assertTrue(self.customer.is_staff)

        deactivate_response = self.client.patch(detail_url, {'is_active': False}, format='json')
        self.assertEqual(deactivate_response.status_code, status.HTTP_200_OK)
        self.customer.refresh_from_db()
        self.assertFalse(self.customer.is_active)
        self.assertTrue(User.objects.filter(pk=self.customer.pk).exists())
        self.assertTrue(Vehicle.objects.filter(pk=vehicle.pk).exists())
        self.assertFalse(Token.objects.filter(pk=token.pk).exists())

    def test_admin_accounts_cannot_be_deactivated(self):
        detail_url = reverse('api_admin_user_detail', kwargs={'pk': self.admin.pk})
        response = self.client.patch(detail_url, {'is_active': False}, format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.is_active)
