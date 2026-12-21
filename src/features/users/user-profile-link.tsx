"use client";

import Link from "next/link";
import { canManageUsers } from "@/lib/api/users";
import { useAuth } from "@/lib/auth/auth-context";
import { cn } from "@/lib/utils";

interface UserProfileLinkProps {
  userId?: string | null;
  name: string;
  className?: string;
}

/**
 * Opens the admin user profile when the viewer can manage users.
 * Other roles see the name as plain text so inventory pages stay usable.
 */
export function UserProfileLink({
  userId,
  name,
  className,
}: UserProfileLinkProps) {
  const { user } = useAuth();
  if (!userId || !canManageUsers(user)) {
    return <span className={className}>{name}</span>;
  }
  return (
    <Link
      href={`/users/${encodeURIComponent(userId)}`}
      className={cn(
        "font-medium text-foreground hover:underline",
        className,
      )}
    >
      {name}
    </Link>
  );
}
