import { useEffect } from 'react';
import AuthLayout from '../../components/AuthLayout';
import LoginForm from '../../components/LoginForm';

// Warm the dashboard chunks while the user types, so they are cached by the
// time login succeeds.
const prefetchDashboards = () => {
  import('../DashBoard/Student');
  import('../DashBoard/Launderer');
  import('../DashBoard/Admin');
};

export default function Login() {
  useEffect(() => {
    prefetchDashboards();
  }, []);

  return (
    <AuthLayout
      title="LaundriX - Login"
      statement="Welcome back. Your laundry is in good hands."
    >
      <LoginForm />
    </AuthLayout>
  );
}
