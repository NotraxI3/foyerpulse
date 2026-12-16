import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import AuthShell from '../components/AuthShell.jsx';
import { useApp } from '../context/AppContext.jsx';

export default function Setup() {
  const { setupOwner, notify } = useApp();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirm: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const update = (key) => (event) => {
    setForm((previous) => ({ ...previous, [key]: event.target.value }));
  };

  const submit = (event) => {
    event.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    const result = setupOwner(form);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    notify('Le foyer est prêt à être utilisé. Tu es le propriétaire.', 'success', 'Installation terminée');
    navigate('/bureau', { replace: true });
  };

  return (
    <AuthShell
      eyebrow="Première installation"
      title="Mettons le foyer en route"
      subtitle="Le site est neuf : crée le compte du propriétaire. Ensuite, tu pourras nommer le Bureau et créer les comptes admin et vendeurs."
      footer={
        <p>
          <ShieldCheck size={14} /> Ce compte n’est créé qu’une seule fois, lors de la première ouverture.
        </p>
      }
    >
      <form className="form auth-form" onSubmit={submit}>
        <div className="form__row">
          <label className="field">
            <span>Prénom</span>
            <span className="input-icon">
              <User size={18} />
              <input value={form.firstName} onChange={update('firstName')} placeholder="Camille" autoComplete="given-name" required />
            </span>
          </label>
          <label className="field">
            <span>Nom</span>
            <span className="input-icon">
              <User size={18} />
              <input value={form.lastName} onChange={update('lastName')} placeholder="Dupont" autoComplete="family-name" required />
            </span>
          </label>
        </div>

        <label className="field">
          <span>Adresse e-mail</span>
          <span className="input-icon">
            <Mail size={18} />
            <input type="email" value={form.email} onChange={update('email')} placeholder="direction@lycee-saint-michel.fr" autoComplete="email" required />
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
                placeholder="6 caractères minimum"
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
                minLength={6}
                required
              />
            </span>
          </label>
        </div>

        {error ? <p className="form__error">{error}</p> : null}

        <button type="submit" className="btn btn--primary btn--block btn--lg">
          Créer le compte propriétaire <ArrowRight size={18} />
        </button>
        <p className="form__legal">
          Après l’installation, la boutique, les activités et les actualités seront vides : le Bureau les remplit au fur et à mesure.
        </p>
      </form>
    </AuthShell>
  );
}
