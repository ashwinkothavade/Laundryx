import AuthLayout from '../../components/AuthLayout';
import SignupForm from '../../components/SignupForm';

export default function Signup() {
  return (
    <AuthLayout
      title="LaundriX - Register"
      statement="Laundry day, handled by someone you can see reviews for."
    >
      <SignupForm />
    </AuthLayout>
  );
}
