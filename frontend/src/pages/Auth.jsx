import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { useAuth } from '../auth.jsx';
import { useAction } from '../lib/hooks.js';
import SonarField from '../components/SonarField.jsx';
import { Logo } from '../components/Layout.jsx';
import { Button, Field, Notice } from '../components/ui.jsx';

export default function Auth({ mode }) {
  const signup = mode === 'signup';
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const { busy, error, run } = useAction();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const { name, email, password } = form;
      await signIn(mode, signup ? { name, email, password } : { email, password });
      navigate('/', { replace: true });
    });
  };

  return (
    <div className="auth">
      <SonarField />
      <motion.form key={mode} className="panel auth-card" onSubmit={submit} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}>
        <Link to="/">
          <Logo />
        </Link>
        <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
        {signup && (
          <Field label="Name">
            <input required minLength={2} autoComplete="name" value={form.name} onChange={set('name')} />
          </Field>
        )}
        <Field label="Email">
          <input required type="email" autoComplete="email" value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Password">
          <input
            required
            type="password"
            minLength={signup ? 8 : 1}
            autoComplete={signup ? 'new-password' : 'current-password'}
            value={form.password}
            onChange={set('password')}
          />
        </Field>
        <Notice>{error}</Notice>
        <Button type="submit" busy={busy}>
          {signup ? 'Create account' : 'Log in'}
        </Button>
        <p className="muted">
          {signup ? 'Already registered? ' : 'New here? '}
          <Link to={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Create an account'}</Link>
        </p>
      </motion.form>
    </div>
  );
}
