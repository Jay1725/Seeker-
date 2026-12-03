import React, { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { formatAuthError, useAuth } from '../../context/AuthContext';
import { UserPreferences } from '../../types/seeker';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Modal } from '../ui/Modal';
import { PageHeader } from '../ui/PageHeader';
import { StatusBanner } from '../ui/StatusBanner';

interface AccountViewsProps {
  section: 'profile' | 'settings' | 'privacy' | 'help';
  preferences: UserPreferences;
  onUpdatePreferences: (next: UserPreferences) => Promise<void>;
  onDeleteAccount: (currentPassword?: string) => Promise<void>;
}

export function AccountViews({
  section,
  preferences,
  onUpdatePreferences,
  onDeleteAccount,
}: AccountViewsProps) {
  const { user, changeUserPassword, requestPasswordReset } = useAuth();

  const [nameInput, setNameInput] = useState(preferences.fullName);
  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Password & Security state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  useEffect(() => {
    setNameInput(preferences.fullName);
  }, [preferences.fullName]);

  const providerIds = user?.providerData.map((p) => p.providerId) ?? [];
  const hasPasswordProvider = providerIds.includes('password');
  const hasGoogleProvider = providerIds.includes('google.com');

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setSavedMessage(null);
    setErrorMessage(null);
    try {
      await onUpdatePreferences({
        ...preferences,
        fullName: nameInput.trim(),
      });
      setSavedMessage('Profile details saved to your account.');
    } catch {
      setErrorMessage('Unable to save your profile right now. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePreference = async (next: UserPreferences) => {
    setErrorMessage(null);
    setSavedMessage(null);
    try {
      await onUpdatePreferences(next);
      setSavedMessage('Preferences saved.');
    } catch {
      setErrorMessage('Unable to save preference changes. Please try again.');
    }
  };

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavedMessage(null);
    setErrorMessage(null);

    if (!currentPassword) {
      setErrorMessage('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage('New passwords do not match.');
      return;
    }

    setUpdatingPassword(true);
    try {
      await changeUserPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSavedMessage('Your account password has been updated.');
    } catch (error) {
      setErrorMessage(formatAuthError(error));
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!user?.email) return;
    setSendingReset(true);
    setSavedMessage(null);
    setErrorMessage(null);
    try {
      await requestPasswordReset(user.email);
      setSavedMessage(`Password reset instructions have been sent to ${user.email}.`);
    } catch (error) {
      setErrorMessage(formatAuthError(error));
    } finally {
      setSendingReset(false);
    }
  };

  if (section === 'profile') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Profile"
          description="Manage your account identity and verified contact details."
        />

        {savedMessage && (
          <StatusBanner
            tone="success"
            title="Saved"
            description={savedMessage}
            onDismiss={() => setSavedMessage(null)}
          />
        )}
        {errorMessage && (
          <StatusBanner
            tone="error"
            title="Save failed"
            description={errorMessage}
            onDismiss={() => setErrorMessage(null)}
          />
        )}

        <Card padding="lg" className="max-w-2xl">
          <form onSubmit={handleSaveProfile} className="space-y-5">
            <div>
              <label
                htmlFor="profile-full-name"
                className="block text-sm font-medium text-[#172536]"
              >
                Full name
              </label>
              <input
                id="profile-full-name"
                type="text"
                maxLength={120}
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  setSavedMessage(null);
                }}
                placeholder="Enter your full name"
                className="mt-1.5 w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-white px-3.5 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="block text-sm font-medium text-[#172536]"
              >
                Verified email address
              </label>
              <input
                id="profile-email"
                type="email"
                readOnly
                value={preferences.email}
                className="mt-1.5 w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-[#F8FAFC] px-3.5 text-sm text-[#6B7280]"
              />
              <p className="mt-1.5 text-xs text-[#287653] font-medium">
                Email verified
              </p>
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                type="submit"
                variant="primary"
                isLoading={isSaving}
                leftIcon={<Check className="h-4 w-4" />}
              >
                Save Profile
              </Button>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  if (section === 'settings') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Settings"
          description="Control editor behavior, notifications, and AI assistance preferences."
        />

        {savedMessage && (
          <StatusBanner
            tone="success"
            title="Saved"
            description={savedMessage}
            onDismiss={() => setSavedMessage(null)}
          />
        )}
        {errorMessage && (
          <StatusBanner
            tone="error"
            title="Save failed"
            description={errorMessage}
            onDismiss={() => setErrorMessage(null)}
          />
        )}

        <Card padding="lg" className="max-w-2xl divide-y divide-[#E3E8EF]">
          <div className="pb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#172536]">Automatic draft saving</h2>
              <p className="mt-1 text-sm text-[#6B7280]">
                Save resume edits and chatbot progress automatically as you work.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.autosaveEnabled}
              onChange={(e) =>
                void handleTogglePreference({
                  ...preferences,
                  autosaveEnabled: e.target.checked,
                })
              }
              aria-label="Enable automatic draft saving"
              className="mt-1 h-4 w-4 accent-[#142B4A] cursor-pointer"
            />
          </div>

          <div className="py-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[#172536]">
                AI clarity &amp; phrasing suggestions
              </h2>
              <p className="mt-1 text-sm text-[#6B7280]">
                Show optional, reviewable AI writing suggestions while editing CV sections.
                Suggestions are never applied without your approval.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.allowAiImprovementHints}
              onChange={(e) =>
                void handleTogglePreference({
                  ...preferences,
                  allowAiImprovementHints: e.target.checked,
                })
              }
              aria-label="Enable AI clarity suggestions"
              className="mt-1 h-4 w-4 accent-[#142B4A] cursor-pointer"
            />
          </div>

          <div className="pt-5 space-y-1">
            <h2 className="text-sm font-semibold text-[#172536]">Security &amp; verification emails</h2>
            <p className="text-sm text-[#6B7280]">
              Essential account verification and password recovery emails are sent automatically
              when requested. Marketing and non-essential email notifications are disabled.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  if (section === 'privacy') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Privacy & Security"
          description="Manage your account password, data retention preferences, and account privacy."
        />

        {savedMessage && (
          <StatusBanner
            tone="success"
            title="Updated"
            description={savedMessage}
            onDismiss={() => setSavedMessage(null)}
          />
        )}
        {errorMessage && (
          <StatusBanner
            tone="error"
            title="Action failed"
            description={errorMessage}
            onDismiss={() => setErrorMessage(null)}
          />
        )}

        <div className="max-w-3xl space-y-5">
          {/* Password & Sign-In Security */}
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center gap-2.5 text-[#142B4A]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#172536]">
                Password &amp; Sign-In Security
              </h2>
            </div>

            <div className="text-sm text-[#6B7280] leading-relaxed">
              Sign-in methods:{' '}
              <span className="font-medium text-[#172536]">
                {[
                  hasPasswordProvider ? 'Email & Password' : null,
                  hasGoogleProvider ? 'Google Account' : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Verified Account'}
              </span>
            </div>

            {hasPasswordProvider ? (
              <form onSubmit={handleChangePassword} className="space-y-4 pt-2 border-t border-[#E3E8EF]">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-[#172536]">Change password</h3>
                  <button
                    type="button"
                    onClick={() => setShowPasswords((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#34577D] hover:text-[#142B4A] cursor-pointer"
                  >
                    {showPasswords ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span>Show</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="sec-current-password"
                      className="block text-xs font-medium text-[#4B5869] mb-1"
                    >
                      Current password
                    </label>
                    <input
                      id="sec-current-password"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg border border-[#E3E8EF] bg-white px-3 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sec-new-password"
                      className="block text-xs font-medium text-[#4B5869] mb-1"
                    >
                      New password
                    </label>
                    <input
                      id="sec-new-password"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 8 chars"
                      className="w-full min-h-[40px] rounded-lg border border-[#E3E8EF] bg-white px-3 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sec-confirm-password"
                      className="block text-xs font-medium text-[#4B5869] mb-1"
                    >
                      Confirm new password
                    </label>
                    <input
                      id="sec-confirm-password"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg border border-[#E3E8EF] bg-white px-3 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void handleSendResetEmail()}
                    disabled={sendingReset}
                    className="text-xs font-medium text-[#34577D] hover:text-[#142B4A] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {sendingReset ? 'Sending reset email...' : 'Send password reset email instead'}
                  </button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={updatingPassword}
                    leftIcon={<Lock className="h-3.5 w-3.5" />}
                  >
                    Update Password
                  </Button>
                </div>
              </form>
            ) : (
              <p className="text-xs text-[#6B7280] leading-relaxed">
                Your account signs in through Google Authentication. Password settings are managed
                directly inside your Google Account security settings.
              </p>
            )}
          </Card>

          <Card padding="lg" className="space-y-3">
            <div className="flex items-center gap-2.5 text-[#142B4A]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#172536]">
                AI Processing &amp; Data Isolation
              </h2>
            </div>
            <p className="text-sm text-[#4B5869] leading-relaxed">
              Your resumes, conversations, and personal contact information are isolated strictly
              to your verified account. Seeker processes CV information solely to organise,
              refine, or evaluate your documents at your request—never to fabricate credentials
              or expose your private records to other users.
            </p>
          </Card>

          <Card padding="lg" className="space-y-3">
            <h2 className="text-base font-semibold text-[#172536]">Data Retention Preference</h2>
            <p className="text-sm text-[#6B7280] leading-relaxed">
              Choose how long Seeker should retain inactive resumes, conversations, and job analyses.
              When a 90-day or 12-month window is selected, items older than that period are removed
              automatically when you open your workspace.
            </p>
            <div className="max-w-xs">
              <label htmlFor="retention-select" className="sr-only">
                Data retention duration
              </label>
              <select
                id="retention-select"
                value={preferences.dataRetentionDays}
                onChange={(e) =>
                  void handleTogglePreference({
                    ...preferences,
                    dataRetentionDays: e.target.value as UserPreferences['dataRetentionDays'],
                  })
                }
                className="w-full min-h-[42px] rounded-lg border border-[#E3E8EF] bg-white px-3 text-sm text-[#172536] focus:border-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#142B4A]/15"
              >
                <option value="until_deleted">Keep until I delete my account</option>
                <option value="365">Keep up to 12 months</option>
                <option value="90">Keep up to 90 days</option>
              </select>
            </div>
          </Card>

          <Card padding="lg" className="space-y-4">
            <h2 className="text-base font-semibold text-[#172536]">Delete Account</h2>
            <p className="text-sm text-[#6B7280] leading-relaxed">
              Permanently delete your Seeker account along with all saved resumes, conversations,
              job match analyses, and private profile details.
            </p>
            <div>
              <Button
                variant="danger"
                size="sm"
                leftIcon={<Trash2 className="h-4 w-4" />}
                onClick={() => {
                  setDeletePassword('');
                  setDeleteModalError(null);
                  setDeleteModalOpen(true);
                }}
              >
                Delete Account
              </Button>
            </div>
          </Card>
        </div>

        <Modal
          isOpen={deleteModalOpen}
          onClose={() => !isDeleting && setDeleteModalOpen(false)}
          title="Permanently delete your Seeker account?"
          description="This permanently erases your resumes, AI conversations, job analyses, and account credentials."
          footer={
            <>
              <Button
                variant="outline"
                onClick={() => setDeleteModalOpen(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                isLoading={isDeleting}
                onClick={async () => {
                  setDeleteModalError(null);
                  if (hasPasswordProvider && !deletePassword.trim()) {
                    setDeleteModalError('Enter your current password to verify your identity.');
                    return;
                  }
                  setIsDeleting(true);
                  setErrorMessage(null);
                  try {
                    await onDeleteAccount(hasPasswordProvider ? deletePassword : undefined);
                    setDeleteModalOpen(false);
                  } catch (error) {
                    const msg = formatAuthError(error);
                    setDeleteModalError(msg);
                    setErrorMessage(msg);
                  } finally {
                    setIsDeleting(false);
                  }
                }}
              >
                Delete Permanently
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <p className="text-sm text-[#6B7280]">
              This action cannot be undone. To protect your data, we verify your identity before
              removing any saved documents or closing your account.
            </p>
            {deleteModalError && (
              <StatusBanner
                tone="error"
                title="Verification required"
                description={deleteModalError}
              />
            )}
            {hasPasswordProvider ? (
              <div>
                <label
                  htmlFor="delete-confirm-password"
                  className="block text-xs font-medium text-[#4B5869] mb-1"
                >
                  Current password
                </label>
                <input
                  id="delete-confirm-password"
                  type="password"
                  autoComplete="current-password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter your password to confirm"
                  className="w-full min-h-[40px] rounded-lg border border-[#E3E8EF] bg-white px-3 text-sm text-[#172536] focus:border-[#B91C1C] focus:outline-none focus:ring-2 focus:ring-[#B91C1C]/15"
                />
              </div>
            ) : (
              <p className="text-xs text-[#4B5869] rounded-lg border border-[#E3E8EF] bg-[#F8FAFC] p-3">
                You will be prompted to confirm your Google sign-in before deletion proceeds.
              </p>
            )}
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Help Centre"
        description="Learn how Seeker guides you from an open conversation to a finished, downloadable PDF."
      />

      <div className="max-w-3xl space-y-4">
        <Card padding="lg" className="space-y-4">
          <h2 className="text-base font-semibold text-[#172536]">How Seeker Works</h2>
          <ol className="space-y-3 text-sm text-[#4B5869] leading-relaxed list-decimal list-inside">
            <li>
              <span className="font-medium text-[#172536]">Provide Information:</span> Tell the
              AI assistant about your background in plain language, paste text, speak with voice
              input, or upload a PDF or DOCX resume.
            </li>
            <li>
              <span className="font-medium text-[#172536]">AI Organises Factual Details:</span>{' '}
              Seeker arranges your details into structured CV sections without inventing roles,
              dates, degrees, or metrics.
            </li>
            <li>
              <span className="font-medium text-[#172536]">Review &amp; Confirm:</span> Inspect
              every section and make edits before generating your document.
            </li>
            <li>
              <span className="font-medium text-[#172536]">Select a Template:</span> Pick from
              eight distinct professional layouts and switch anytime without re-entering data.
            </li>
            <li>
              <span className="font-medium text-[#172536]">Edit &amp; Download PDF:</span> Refine
              text in the live editor and export a clean, text-selectable PDF.
            </li>
          </ol>
        </Card>
      </div>
    </div>
  );
}
