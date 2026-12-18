import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  CreditCard,
  HelpCircle,
  Lock,
  Printer,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  XCircle,
} from 'lucide-react';
import { PageHeader, SectionHead, MembershipStatusBadge, ClassSelect, ConfirmDialog } from '../components/UI.jsx';
import MemberCard from '../components/MemberCard.jsx';
import { useApp } from '../context/AppContext.jsx';
import { getMembership } from '../lib/selectors.js';
import { MANAGER_ROLES, formatDate, fullName } from '../lib/utils.js';

export default function Membership() {
  const { currentUser, db, isStaff, requestMembership, cancelMembershipRequest, notify } = useApp();
  const membership = currentUser ? getMembership(db, currentUser.id) : null;
  const [name, setName] = useState(currentUser ? fullName(currentUser) : '');
  const [classe, setClasse] = useState(currentUser?.classe || '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancelConfirm, setCancelConfirm] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const result = await requestMembership({ name, classe });
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      notify(result.error, 'error', 'Demande impossible');
      return;
    }
    notify('Ta demande a bien été envoyée. Le Bureau va la vérifier.', 'success', 'Demande envoyée');
  };

  const pending = membership?.status === 'en_attente';
  const validated = membership?.status === 'validee';
  const revoked = membership?.status === 'revoquee';
  const cancelled = membership?.status === 'annulee';
  const canManage = Boolean(currentUser && MANAGER_ROLES.includes(currentUser.role));

  return (
    <div className="membership-page">
      <PageHeader
        eyebrow="Adhésion au foyer"
        title="Ta carte de membre, ton sésame"
        lead="Une adhésion simple et gratuite pour profiter du foyer, de ses activités et de ses avantages tout au long de l’année."
        actions={
          validated ? (
            <button type="button" className="btn btn--outline" onClick={() => window.print()}>
              <Printer size={18} /> Imprimer ma carte
            </button>
          ) : null
        }
      />

      <section className="section section--tight">
        <div className="container">
          {!currentUser ? (
            <div className="membership-guest">
              <div className="membership-guest__card">
                <MemberCard
                  membership={{
                    name: 'Ton nom',
                    classe: 'Ta classe',
                    number: 'à attribuer',
                    requestedAt: new Date().toISOString(),
                    decidedAt: new Date().toISOString(),
                  }}
                />
                <p className="membership-guest__caption">
                  <ShieldCheck size={15} /> Une carte numérique, accessible depuis ton compte.
                </p>
              </div>
              <div className="membership-guest__copy">
                <span className="eyebrow"><Sparkles size={15} /> Rejoins le foyer</span>
                <h2>Un compte, une demande, et ta carte est à toi.</h2>
                <p>
                  Connecte-toi ou crée ton compte élève pour demander ton adhésion. Indique simplement
                  ton nom et ta classe : le Bureau valide ta demande, puis ta carte apparaît ici.
                </p>
                <div className="membership-guest__actions">
                  <Link to="/inscription" className="btn btn--primary btn--lg">
                    Créer mon compte <ArrowRight size={18} />
                  </Link>
                  <Link to="/connexion?redirect=/carte-membre" className="btn btn--outline btn--lg">
                    J’ai déjà un compte
                  </Link>
                </div>
                <div className="membership-mini-steps">
                  <span><Check size={15} /> Gratuit</span>
                  <span><Check size={15} /> Validation rapide</span>
                  <span><Check size={15} /> 100% en ligne</span>
                </div>
              </div>
            </div>
          ) : isStaff ? (
            <div className="staff-callout">
              <span className="staff-callout__icon"><ShieldCheck size={28} /></span>
              <div>
                <h2>{canManage ? 'Tu fais partie de l’équipe du foyer' : 'Tu es vendeur au foyer'}</h2>
                <p>
                  {canManage
                    ? 'Les demandes d’adhésion et les cartes des élèves se gèrent depuis l’espace Bureau. Tu peux y valider ou révoquer une adhésion en un clic.'
                    : 'Les adhésions sont gérées par le Bureau. Depuis ton espace, tu prépares les commandes et les produits du foyer.'}
                </p>
                <Link to={canManage ? '/bureau?onglet=adhesions' : '/bureau'} className="btn btn--primary">
                  {canManage ? 'Gérer les adhésions' : 'Ouvrir mon espace'} <ArrowRight size={17} />
                </Link>
              </div>
            </div>
          ) : validated ? (
            <div className="membership-validated">
              <div className="membership-validated__card">
                <MemberCard membership={membership} />
                <div className="membership-validated__actions">
                  <button type="button" className="btn btn--primary" onClick={() => window.print()}>
                    <Printer size={17} /> Imprimer ma carte
                  </button>
                  <Link to="/activites" className="btn btn--outline">
                    Voir les activités <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
              <aside className="membership-side">
                <span className="badge badge--green"><BadgeCheck size={14} /> Adhésion validée</span>
                <h2>Bienvenue au foyer, {currentUser.firstName} !</h2>
                <p>Ta carte est active. Garde ton numéro de membre sous la main pour les activités.</p>
                <dl className="detail-list">
                  <div><dt>Membre</dt><dd>{membership.name}</dd></div>
                  <div><dt>Classe</dt><dd>{membership.classe}</dd></div>
                  <div><dt>Numéro</dt><dd>{membership.number}</dd></div>
                  <div><dt>Validée le</dt><dd>{formatDate(membership.decidedAt)}</dd></div>
                </dl>
                <div className="member-benefits">
                  <h3>Tes avantages</h3>
                  <ul>
                    <li><Check size={15} /> Activités gratuites ou en priorité</li>
                    <li><Check size={15} /> Boissons offertes lors des soirées</li>
                    <li><Check size={15} /> Offres spéciales à la boutique</li>
                    <li><Check size={15} /> Un vote à l’assemblée du foyer</li>
                  </ul>
                </div>
              </aside>
            </div>
          ) : (
            <div className="membership-request">
              <div className="membership-form-card">
                <div className="membership-form-card__head">
                  <span className="membership-form-card__icon"><Ticket size={24} /></span>
                  <div>
                    <h2>{pending ? 'Ta demande est en cours' : revoked || cancelled ? 'Nouvelle demande d’adhésion' : 'Demander ma carte de membre'}</h2>
                    <p>{pending ? 'Le Bureau doit maintenant valider ton adhésion.' : 'Vérifie tes informations avant de les envoyer au Bureau.'}</p>
                  </div>
                </div>

                {pending ? (
                  <div className="membership-pending">
                    <div className="membership-pending__status">
                      <span className="membership-pending__pulse"><Clock size={22} /></span>
                      <div>
                        <strong>Demande envoyée le {formatDate(membership.requestedAt)}</strong>
                        <span>En attente de validation par le Bureau</span>
                      </div>
                      <MembershipStatusBadge status={membership.status} />
                    </div>
                    <div className="membership-steps">
                      <div className="mstep mstep--done"><span><Check size={14} /></span><p>Compte créé</p></div>
                      <div className="mstep mstep--done"><span><Check size={14} /></span><p>Demande envoyée</p></div>
                      <div className="mstep mstep--current"><span>3</span><p>Validation du Bureau</p></div>
                      <div className="mstep"><span>4</span><p>Carte disponible</p></div>
                    </div>
                    <div className="membership-recap">
                      <div><span>Nom indiqué</span><strong>{membership.name}</strong></div>
                      <div><span>Classe</span><strong>{membership.classe}</strong></div>
                    </div>
                    <p className="membership-pending__note">
                      <Clock size={15} /> Le Bureau valide généralement les demandes en quelques jours. Reviens
                      consulter cette page pour voir ta carte.
                    </p>
                    <div className="membership-cancel">
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setCancelConfirm(true)}>
                        Annuler ma demande
                      </button>
                      <span>Tu pourras envoyer une nouvelle demande plus tard.</span>
                    </div>
                  </div>
                ) : (
                  <>
                    {revoked ? (
                      <div className="inline-alert inline-alert--warning">
                        <XCircle size={18} />
                        <span>
                          Ton ancienne adhésion a été révoquée. Tu peux envoyer une nouvelle demande ci-dessous.
                        </span>
                      </div>
                    ) : null}
                    {cancelled ? (
                      <div className="inline-alert inline-alert--warning">
                        <XCircle size={18} />
                        <span>
                          Ta précédente demande a été annulée. Tu peux en envoyer une nouvelle quand tu veux.
                        </span>
                      </div>
                    ) : null}
                    <form className="form" onSubmit={submit}>
                      <div className="form__row">
                        <label className="field">
                          <span>Nom complet</span>
                          <input
                            type="text"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Prénom et nom"
                            required
                            autoComplete="name"
                          />
                        </label>
                        <label className="field">
                          <span>Classe</span>
                          <ClassSelect value={classe} onChange={(event) => setClasse(event.target.value)} id="membership-classe" />
                        </label>
                      </div>
                      {error ? <p className="form__error">{error}</p> : null}
                      <div className="membership-form-card__foot">
                        <p><Lock size={14} /> Tes informations ne sont visibles que par le Bureau.</p>
                        <button type="submit" className="btn btn--primary btn--lg" disabled={submitting}>
                          Envoyer ma demande <ArrowRight size={18} />
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>

              <aside className="membership-side">
                <span className="eyebrow">Ce que ta carte t’apporte</span>
                <h2>Bien plus qu’un bout de carton.</h2>
                <ul className="benefit-list">
                  <li><span><Ticket size={18} /></span><div><strong>Activités du foyer</strong><p>Accès aux tournois, soirées et sorties, souvent en priorité.</p></div></li>
                  <li><span><CreditCard size={18} /></span><div><strong>Avantages boutique</strong><p>Des offres réservées aux adhérents sur les produits du foyer.</p></div></li>
                  <li><span><Users size={18} /></span><div><strong>Une voix au foyer</strong><p>Participe aux décisions et aux projets de l’association.</p></div></li>
                  <li><span><ShieldCheck size={18} /></span><div><strong>Données protégées</strong><p>Ta demande est examinée uniquement par les membres du Bureau.</p></div></li>
                </ul>
                <div className="membership-side__help">
                  <HelpCircle size={18} />
                  <p>Une question sur ton adhésion ? Passe au foyer ou écris à foyer@lycee-saint-michel.fr.</p>
                </div>
              </aside>
            </div>
          )}
        </div>
      </section>

      <section className="section section--cream">
        <div className="container">
          <SectionHead
            eyebrow="Bon à savoir"
            title="Les questions fréquentes"
            text="Tout ce qu’il faut savoir avant de demander ta carte."
          />
          <div className="faq-grid">
            <details className="faq">
              <summary>L’adhésion est-elle payante ?</summary>
              <p>Non. L’adhésion au foyer est gratuite pour tous les élèves du lycée Saint-Michel.</p>
            </details>
            <details className="faq">
              <summary>Combien de temps prend la validation ?</summary>
              <p>Le Bureau vérifie les demandes plusieurs fois par semaine. Le délai moyen est de quelques jours.</p>
            </details>
            <details className="faq">
              <summary>Où utiliser ma carte ?</summary>
              <p>Au foyer pour les activités, à la boutique pour les offres adhérents et lors des événements du lycée.</p>
            </details>
            <details className="faq">
              <summary>Que se passe-t-il si mon adhésion est révoquée ?</summary>
              <p>Tu peux envoyer une nouvelle demande depuis cette page. Le Bureau te recontactera si besoin.</p>
            </details>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={cancelConfirm}
        title="Annuler ta demande ?"
        message="Ta demande en attente sera annulée. Tu pourras en envoyer une nouvelle quand tu veux, depuis cette page."
        confirmLabel="Annuler la demande"
        onCancel={() => setCancelConfirm(false)}
        onConfirm={async () => {
          const result = await cancelMembershipRequest();
          setCancelConfirm(false);
          if (!result.ok) notify(result.error, 'error');
          else notify('Ta demande a bien été annulée.', 'info', 'Demande annulée');
        }}
      />
    </div>
  );
}
