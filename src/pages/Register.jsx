import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, GraduationCap, Lock, Mail, User } from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { ClassSelect } from '../components/UI.jsx';
import { useApp } from '../context/AppContext.jsx';

export default function Register() {
  const { currentUser, register, notify, serverError, mode } = useApp();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    classe: '',
    password: '',
    confirm: '',
    consent: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const redirect = params.get('redirect');
  const target = redirect && redirect.startsWith('/') ? redirect : '/compte';

  if (currentUser) return <Navigate to={target} replace />;

  const update = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    if (!form.consent) {
      setError('Merci de confirmer l’utilisation de tes informations par le foyer.');
      return;
    }
    setBusy(true);
    const result = await register({
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email,
      password: form.password,
      classe: form.classe,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    notify(`Bienvenue au foyer, ${result.user.firstName} !`, 'success', 'Compte créé');
    navigate(target, { replace: true });
  };

  return (
    <AuthShell
      eyebrow="Bienvenue au foyer"
      title="Créer mon compte"
      subtitle="Un compte élève pour commander, t’inscrire aux activités et demander ta carte de membre."
      footer={
        <p>
          Déjà un compte ? <Link to="/connexion">Se connecter</Link>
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
        <div className="form__row">
          <label className="field">
            <span>Prénom</span>
            <span className="input-icon">
              <User size={18} />
              <input
                type="text"
                value={form.firstName}
                onChange={update('firstName')}
                placeholder="Léa"
                autoComplete="given-name"
                required
              />
            </span>
          </label>
          <label className="field">
            <span>Nom</span>
            <span className="input-icon">
              <User size={18} />
              <input
                type="text"
                value={form.lastName}
                onChange={update('lastName')}
                placeholder="Martin"
                autoComplete="family-name"
                required
              />
            </span>
          </label>
        </div>

        <label className="field">
          <span>Classe</span>
          <span className="input-icon">
            <GraduationCap size={18} />
            <ClassSelect value={form.classe} onChange={update('classe')} id="register-classe" />
          </span>
        </label>

        <label className="field">
          <span>Adresse e-mail</span>
          <span className="input-icon">
            <Mail size={18} />
            <input
              type="email"
              value={form.email}
              onChange={update('email')}
              placeholder="prenom@exemple.fr"
              autoComplete="email"
              required
            />
          </span>
        </label>

        <div className="form__row">
          <label className="field">
            <span>Mot de passe</span>
            <span className="input-icon">
              <Lock size={18} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={update('password')}
                placeholder="6 caractères min."
                autoComplete="new-password"
                minLength={6}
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
          <label className="field">
            <span>Confirmer</span>
            <span className="input-icon">
              <Lock size={18} />
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.confirm}
                onChange={update('confirm')}
                placeholder="Répète le mot de passe"
                autoComplete="new-password"
                required
              />
            </span>
          </label>
        </div>

        <label className="checkbox">
          <input type="checkbox" checked={form.consent} onChange={update('consent')} />
          <span>
            J’accepte que mon nom et ma classe soient transmis au Bureau pour la gestion des
            commandes, activités et adhésions du foyer.
          </span>
        </label>

        {error ? <p className="form__error">{error}</p> : null}

        <button type="submit" className="btn btn--primary btn--block btn--lg" disabled={busy}>
          {busy ? 'Création du compte…' : 'Créer mon compte'} <ArrowRight size={18} />
        </button>
        <p className="form__legal">
          Tes informations restent réservées au foyer et ne sont jamais partagées à l’extérieur.
        </p>
      </form>
    </AuthShell>
  );
}
