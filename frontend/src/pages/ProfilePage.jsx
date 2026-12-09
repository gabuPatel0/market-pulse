import { useState } from 'react';
import axiosClient from '../api/axiosClient';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

export function ProfilePage() {
  const { user, setUser } = useAuth();

  if (!user) {
    return (
      <div className="mp-settings-wrap" aria-busy="true" aria-label="Loading profile">
        <div className="space-y-2">
          <div className="h-6 w-44 rounded bg-slate-200 animate-pulse" />
          <div className="h-4 w-72 rounded bg-slate-200 animate-pulse" />
        </div>
        <div className="mp-settings-sheet p-6 space-y-4">
          <div className="h-16 w-full rounded bg-slate-100 animate-pulse" />
          <div className="h-24 w-full rounded bg-slate-100 animate-pulse" />
        </div>
      </div>
    );
  }

  return <ProfileForm key={user.id} user={user} setUser={setUser} />;
}

function ProfileForm({ user, setUser }) {
  const { showToast } = useToast();
  const [name, setName] = useState(user.name || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileSaving(true);

    try {
      const res = await axiosClient.patch('/auth/me', { name: name.trim() });
      setUser(res.data.user);
      showToast({ type: 'success', text: 'Display name saved.' });
    } catch (err) {
      setProfileError(err.message || 'Unable to update profile');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPasswordError('');

    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      await axiosClient.patch('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast({ type: 'success', text: 'Password updated.' });
    } catch (err) {
      setPasswordError(err.message || 'Unable to update password');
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
              notice={profileError ? { type: 'error', text: profileError } : null}
              onDismiss={() => setProfileError('')}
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
              notice={passwordError ? { type: 'error', text: passwordError } : null}
              onDismiss={() => setPasswordError('')}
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
