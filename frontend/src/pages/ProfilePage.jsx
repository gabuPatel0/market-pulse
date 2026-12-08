import { useState } from 'react';
import axiosClient from '../api/axiosClient';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { useAuth } from '../hooks/useAuth';

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState(null);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileNotice(null);
    setProfileSaving(true);

    try {
      const res = await axiosClient.patch('/auth/me', { name: name.trim() });
      setUser(res.data.user);
      setProfileNotice({ type: 'success', text: 'Display name saved.' });
    } catch (err) {
      setProfileNotice({ type: 'error', text: err.message || 'Unable to update profile' });
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPasswordNotice(null);

    if (newPassword !== confirmPassword) {
      setPasswordNotice({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    setPasswordSaving(true);
    try {
      await axiosClient.patch('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice({ type: 'success', text: 'Password updated.' });
    } catch (err) {
      setPasswordNotice({ type: 'error', text: err.message || 'Unable to update password' });
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="mp-settings-wrap">
      <div>
        <h1 className="text-xl font-semibold tracking-[-0.015em] text-slate-900">
          Profile &amp; security
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your display name and account password.
        </p>
      </div>

      <div className="mp-settings-sheet">
        <section className="mp-settings-row">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Account details</h2>
            <p className="mt-1 text-xs text-slate-500">
              Workspace role and activation status assigned by your Administrator.
            </p>
          </div>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="mt-0.5 font-medium text-slate-900 break-all">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Role</dt>
              <dd className="mt-0.5 font-medium text-slate-900">{user?.role}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Status</dt>
              <dd className="mt-0.5 font-medium capitalize text-emerald-800">{user?.status}</dd>
            </div>
          </dl>
        </section>

        <section className="mp-settings-row">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Display name</h2>
            <p className="mt-1 text-xs text-slate-500">
              Shown on leads, notes, and task assignments across teams.
            </p>
          </div>
          <div>
            <NoticeBanner
              notice={profileNotice}
              onDismiss={() => setProfileNotice(null)}
              className="mb-4"
            />
            <form onSubmit={handleProfileSave} className="space-y-4">
              <div>
                <label htmlFor="profile-name" className="block text-sm font-medium text-slate-700">
                  Full name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mp-input mt-1.5"
                />
              </div>
              <button type="submit" disabled={profileSaving} className="mp-btn-primary">
                {profileSaving ? 'Saving…' : 'Save name'}
              </button>
            </form>
          </div>
        </section>

        <section className="mp-settings-row">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Change password</h2>
            <p className="mt-1 text-xs text-slate-500">
              Minimum 6 characters required. Confirm current credentials before saving.
            </p>
          </div>
          <div>
            <NoticeBanner
              notice={passwordNotice}
              onDismiss={() => setPasswordNotice(null)}
              className="mb-4"
            />
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div>
                <label htmlFor="current-pwd" className="block text-sm font-medium text-slate-700">
                  Current password
                </label>
                <input
                  id="current-pwd"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mp-input mt-1.5"
                />
              </div>
              <div className="mp-settings-pwd-pair">
                <div>
                  <label htmlFor="new-pwd" className="block text-sm font-medium text-slate-700">
                    New password
                  </label>
                  <input
                    id="new-pwd"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="mp-input mt-1.5"
                  />
                </div>
                <div>
                  <label htmlFor="confirm-pwd" className="block text-sm font-medium text-slate-700">
                    Confirm new password
                  </label>
                  <input
                    id="confirm-pwd"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mp-input mt-1.5"
                  />
                </div>
              </div>
              <button type="submit" disabled={passwordSaving} className="mp-btn-primary">
                {passwordSaving ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
