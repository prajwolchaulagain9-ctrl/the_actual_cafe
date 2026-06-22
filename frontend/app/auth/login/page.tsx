import { Suspense } from 'react';
import LoginForm from './login-form';

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="w-full bg-white rounded-2xl shadow-card p-6 border border-border">Loading...</div>}>
      <LoginForm forcedMode="customer" />
    </Suspense>
  );
}
