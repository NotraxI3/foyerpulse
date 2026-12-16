import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { useApp } from '../context/AppContext.jsx';

export default function Login() {
  const { currentUser, login, notify, serverError, mode } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const redirect = params.get('redirect');
  const target = redirect && redirect.startsWith('/') ? redirect : '/compte';

  if (currentUser) return <Navigate to={target} replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    const result = await login(email, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    notify(`Content de te revoir, ${result.user.firstName} !`, 'success', 'Connexion réussie');
    navigate(target, { replace: true });
  };

  return (
    <AuthShell
      eyebrow="Bon retour au foyer"
      title="Connexion"
      subtitle="Retrouve tes commandes, tes inscriptions et ta carte de membre."
      footer={
        <p>
          Pas encore de compte ? <Link to="/inscription">Créer un compte élève</Link>
        </p>
      }
    >
      <form className="form auth-form" onSubmit={submit}>
        {mode === 'api_error' && serverError ? (
          <p className="form__error" role="alert">
            {serverError}
            <br />
            <small>Le site ne peut pas se connecter à la base de données. Vérifie <code>backend/config.php</code> puis importe <code>backend/schema.sql</code> dans ta base MariaDB.</small>
          </p>
        ) : null}
        <label className="field">
          <span>Adresse e-mail</span>
          <span className="input-icon">
            <Mail size={18} />
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="prenom@exemple.fr"
              autoComplete="email"
              required
            />
          </span>
        </label>
        <label className="field">
          <span>Mot de passe</span>
          <span className="input-icon">
            <Lock size={18} />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Ton mot de passe"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="input-icon__button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>
        {error ? <p className="form__error">{error}</p> : null}
        <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={busy}>
          {busy ? 'Connexion…' : 'Se connecter'} <ArrowRight size={18} />
        </button>
        <p className="form__legal">
          Le site est neuf : le compte propriétaire est créé à la première ouverture. Le Bureau crée ensuite les comptes élèves, admins et vendeurs.
        </p>
      </form>
    </AuthShell>
  );
}
