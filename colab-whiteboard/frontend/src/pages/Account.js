import { BadgeCheck, Bell, CircleUserRound, Settings2, ShieldCheck } from "lucide-react";
import "../styles/Account.css";

const Account = () => {
  return (
    <main className="account-page">
      <section className="account-hero">
        <div className="account-avatar">
          <CircleUserRound size={56} />
        </div>
        <div className="account-hero-copy">
          <p className="account-eyebrow">Account</p>
          <h1>Alex Morgan</h1>
          <p>Manage your profile, notifications, and workspace preferences.</p>
        </div>
        <div className="account-status">
          <BadgeCheck size={16} />
          <span>Verified workspace member</span>
        </div>
      </section>

      <section className="account-grid">
        <article className="account-card">
          <div className="account-card-heading">
            <ShieldCheck size={18} />
            <h2>Profile</h2>
          </div>
          <div className="account-details">
            <div>
              <span>Name</span>
              <strong>Alex Morgan</strong>
            </div>
            <div>
              <span>Email</span>
              <strong>alex@example.com</strong>
            </div>
            <div>
              <span>Role</span>
              <strong>Designer</strong>
            </div>
          </div>
        </article>

        <article className="account-card">
          <div className="account-card-heading">
            <Bell size={18} />
            <h2>Notifications</h2>
          </div>
          <p className="account-card-copy">
            Control board updates, invitations, and reminder emails.
          </p>
          <button type="button" className="account-button">
            Manage notifications
          </button>
        </article>

        <article className="account-card">
          <div className="account-card-heading">
            <Settings2 size={18} />
            <h2>Preferences</h2>
          </div>
          <p className="account-card-copy">
            Change theme, access controls, and workspace defaults.
          </p>
          <button type="button" className="account-button account-button--ghost">
            Open settings
          </button>
        </article>
      </section>
    </main>
  );
};

export default Account;