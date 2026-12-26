import { Loader2Icon, SaveIcon, Trash2Icon, UploadIcon, UserCogIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getInitials } from "@/lib/utils/format";
import { ApiError } from "@/types/api";
import { USER_AVATAR_LIMITS } from "@/features/auth/services/user-avatar-api";
import { superAdminUsersApi } from "../../live/super-admin-users-api";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useUnsavedGuard } from "../../hooks/use-unsaved-guard";
import { USERS_MOCK_MODE } from "../../data/config";
import { useUser, useUserMutations } from "../../data/hooks";
import type { UserAggregate } from "../../data/types";
import { PHONE_ERROR, isValidOptionalPhone, sanitizePhone } from "@/lib/utils/phone";

interface EditUserIdentityDrawerProps {
  user: UserAggregate | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditUserIdentityDrawer({
  user: listedUser,
  open,
  onOpenChange,
}: EditUserIdentityDrawerProps) {
  const mutations = useUserMutations();
  // The directory row does not carry the phone number: load the full account so saving never blanks a stored value.
  const full = useUser(open && !USERS_MOCK_MODE && listedUser ? listedUser.identity.id : "");
  const user = USERS_MOCK_MODE ? listedUser : (full.data ?? null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [theme, setTheme] = useState<"system" | "light" | "dark">("system");
  const [notifications, setNotifications] = useState(true);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!USER_AVATAR_LIMITS.mimeTypes.some(type => type === file.type)) {
      toast.error("Please choose a PNG, JPEG, or WebP image.");
      e.target.value = "";
      return;
    }
    if (file.size > USER_AVATAR_LIMITS.maxBytes) {
      toast.error("Image must be smaller than 2 MB.");
      e.target.value = "";
      return;
    }

    setAvatarUploading(true);
    try {
      if (!USERS_MOCK_MODE) {
        await superAdminUsersApi.uploadAvatar(user.identity.id, file);
        toast.success("User avatar updated.");
        await full.refetch();
      } else {
        const previewUrl = URL.createObjectURL(file);
        setAvatarUrl(previewUrl);
        toast.success("Avatar preview updated (demo mode).");
      }
    } catch (err) {
      toast.error(ApiError.isApiError(err) ? err.message : "Failed to upload avatar.");
    } finally {
      setAvatarUploading(false);
      e.target.value = "";
    }
  };

  const handleResetAvatar = async () => {
    if (!user) return;
    setAvatarUrl("");
    if (!USERS_MOCK_MODE) {
      setAvatarUploading(true);
      try {
        await superAdminUsersApi.removeAvatar(user.identity.id);
        toast.success("User avatar reset to default initials.");
        await full.refetch();
      } catch (err) {
        toast.error("Failed to reset avatar.");
      } finally {
        setAvatarUploading(false);
      }
    }
  };

  const [previousUser, setPreviousUser] = useState<readonly unknown[] | null>(null);
  const nextUser = [user];
  if (previousUser === null || nextUser.some((value, index) => !Object.is(value, previousUser[index]))) {
    setPreviousUser(nextUser);

    if (user) {
      setName(user.identity.name);
      setPhone(sanitizePhone(user.identity.phone));
      setAvatarUrl(user.identity.avatarUrl ?? "");
      setTheme(user.identity.themePreference ?? "system");
      setNotifications(user.identity.notificationsEnabled ?? true);
    }

  }

  const dirty = useMemo(() => {
    if (!user) return false;
    return (
      name.trim() !== user.identity.name ||
      (phone.trim() || null) !== (sanitizePhone(user.identity.phone) || null) ||
      (avatarUrl.trim() || null) !== (user.identity.avatarUrl ?? null) ||
      (USERS_MOCK_MODE &&
        (theme !== (user.identity.themePreference ?? "system") ||
          notifications !== (user.identity.notificationsEnabled ?? true)))
    );
  }, [user, name, phone, avatarUrl, theme, notifications]);

  const { requestClose, guardDialog } = useUnsavedGuard({
    dirty,
    onDiscard: () => onOpenChange(false),
    label: "user identity changes",
  });

  if (!listedUser) return null;
  if (!user) {
    // Live mode: wait for the full account before showing editable fields.
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="sm:max-w-md w-full p-0 flex flex-col">
          <SheetHeader className="p-5 border-b border-slate-200 text-left">
            <SheetTitle className="text-base font-bold">Edit User Identity</SheetTitle>
            <SheetDescription className="text-xs text-slate-600">
              {full.isError ? "The account could not be loaded. Close this panel and try again." : "Loading account…"}
            </SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    );
  }

  const phoneInvalid = !isValidOptionalPhone(phone);

  const handleSave = () => {
    if (phoneInvalid) return;
    mutations.updateUserIdentity.mutate(
      {
        userId: user.identity.id,
        name: name.trim(),
        phone: phone.trim() || null,
        avatarUrl: avatarUrl.trim() || null,
        themePreference: theme,
        notificationsEnabled: notifications,
      },
      {
        onSuccess: () => onOpenChange(false),
      },
    );
  };

  return (
    <>
      <Sheet open={open} onOpenChange={(o) => (o ? onOpenChange(true) : requestClose())}>
        <SheetContent side="right" className="sm:max-w-md w-full p-0 flex flex-col bg-white text-slate-900 shadow-2xl border-l border-slate-200">
          <SheetHeader className="p-5 border-b border-slate-200 bg-white space-y-1.5 text-left">
            <SheetTitle className="text-base font-bold flex items-center gap-2 text-slate-900">
              <div className="size-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                <UserCogIcon className="size-4.5" />
              </div>
              <span>Edit User Identity</span>
            </SheetTitle>
            <SheetDescription className="text-xs text-slate-600 font-normal leading-relaxed">
              Update personal identity attributes and system preferences for <strong className="text-slate-800 font-medium">{user.identity.name}</strong>.
            </SheetDescription>
          </SheetHeader>

        <SheetBody className="p-4 space-y-4 flex-1 overflow-y-auto text-xs">
          <div className="space-y-1.5">
            <Label htmlFor="edit-name" className="text-xs font-semibold">
              Full Name <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="edit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-8.5 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-email-readonly" className="text-xs font-semibold">
              Email Address <span className="text-slate-400 font-normal">(Primary Identity Key)</span>
            </Label>
            <Input
              id="edit-email-readonly"
              value={user.identity.email}
              readOnly
              disabled
              className="h-8.5 text-xs bg-slate-100 text-slate-500"
            />
            <p className="text-xs text-slate-500 leading-normal">
              Email address changes require a multi-party identity verification workflow and cannot be altered directly.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="edit-phone" className="text-xs font-semibold">
              Phone Number
            </Label>
            <Input
              id="edit-phone"
              type="tel"
              inputMode="numeric"
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(sanitizePhone(e.target.value))}
              aria-invalid={phoneInvalid}
              placeholder="10-digit mobile number"
              className="h-8.5 text-xs"
            />
          </div>

          {/* Avatar Moderation & Management */}
          <div className="space-y-2 pt-1 border-t border-border">
            <Label className="text-xs font-semibold block">
              Profile Avatar
            </Label>

            <div className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 bg-slate-50/50">
              <div className="relative shrink-0">
                <Avatar className="size-11 border border-slate-200 shrink-0">
                  {avatarUrl ? (
                    <AvatarImage src={avatarUrl} alt={name || "User"} className="object-cover" />
                  ) : null}
                  <AvatarFallback className="bg-slate-200 text-slate-700 font-bold text-xs">
                    {getInitials(name || user.identity.name)}
                  </AvatarFallback>
                </Avatar>
                {avatarUploading && (
                  <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center">
                    <Loader2Icon className="size-4 text-white animate-spin" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-slate-800 truncate">
                  {avatarUrl ? "Custom avatar active" : "Using system initials fallback"}
                </p>
                <p className="text-[11px] text-slate-500">
                  {avatarUrl
                    ? "Super Admins can replace or reset this user's avatar."
                    : "No custom image uploaded by this user."}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={USER_AVATAR_LIMITS.mimeTypes.join(",")}
                  className="hidden"
                  onChange={handleAvatarFileChange}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={avatarUploading}
                  className="h-7 text-xs gap-1 font-medium"
                  onClick={() => fileInputRef.current?.click()}
                  title="Upload a new profile picture for this user"
                >
                  <UploadIcon className="size-3" />
                  {avatarUrl ? "Change" : "Upload"}
                </Button>

                {avatarUrl ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={avatarUploading}
                    className="h-7 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200 gap-1 font-medium"
                    onClick={handleResetAvatar}
                    title="Clear / reset this user's avatar"
                  >
                    <Trash2Icon className="size-3" />
                    Reset
                  </Button>
                ) : null}
              </div>
            </div>

            {USERS_MOCK_MODE && (
              <div className="space-y-1 pt-1">
                <Label htmlFor="edit-avatar" className="text-[11px] text-slate-500">
                  Custom Avatar URL (Demo Mode)
                </Label>
                <Input
                  id="edit-avatar"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                  className="h-8.5 text-xs"
                />
              </div>
            )}
          </div>

          {USERS_MOCK_MODE && (
          <div className="pt-2 border-t border-border space-y-3">
            <span className="font-semibold text-slate-800 block">
              Display & Delivery Preferences
            </span>

            <div className="space-y-1.5">
              <Label htmlFor="theme-select" className="text-xs">
                Interface Color Scheme
              </Label>
              <Select value={theme} onValueChange={(val) => setTheme(val as typeof theme)}>
                <SelectTrigger id="theme-select" className="h-8.5 text-xs">
                  <SelectValue placeholder="Theme" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="system">System Synchronized</SelectItem>
                  <SelectItem value="light">Light Mode</SelectItem>
                  <SelectItem value="dark">Dark Mode</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                <Label htmlFor="notif-toggle" className="text-xs font-semibold cursor-pointer">
                  Security & Operational Notifications
                </Label>
                <p className="text-xs text-slate-400">
                  Allow tenant alerts and password notifications to be sent to this user.
                </p>
              </div>
              <Switch
                id="notif-toggle"
                checked={notifications}
                onCheckedChange={setNotifications}
              />
            </div>
          </div>
          )}
        </SheetBody>

        <div className="p-3 border-t border-border bg-slate-50 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={requestClose}
            className="text-xs"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={!name.trim() || mutations.updateUserIdentity.isPending}
            onClick={handleSave}
            className="text-xs gap-2 bg-blue-600 hover:bg-blue-700"
          >
            <SaveIcon className="size-3.5" />
            <span>Save Profile</span>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
    {guardDialog}
    </>
  );
}
