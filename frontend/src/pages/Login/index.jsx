import AuthLayout from '../../components/AuthLayout';
import LoginForm from '../../components/LoginForm';

export default function Login() {
  return (
    <AuthLayout
      title="LaundriX - Login"
      statement="Welcome back. Your laundry is in good hands."
    >
      <LoginForm />
    </AuthLayout>
  );
}
