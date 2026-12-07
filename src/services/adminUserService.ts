import { supabase, isSupabaseConfigured } from '../utils/supabaseClient';

export type AdminRole = 'super_admin' | 'admin' | 'manager' | 'editor';

export interface AdminUserRecord {
  id: string;
  email: string;
  role: AdminRole;
  name?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Verify whether an authenticated Supabase user has an active admin record
 * strictly by matching auth user UUID against public.admin_users.
 */
export async function fetchAdminProfile(
  userId: string
): Promise<{ name: string; email: string; role: string } | null> {
  if (!isSupabaseConfigured() || !userId) {
    return null;
  }

  try {
    const { data: adminRecord, error } = await supabase
      .from('admin_users')
      .select('id, email, role, name, is_active')
      .eq('id', userId)
      .eq('is_active', true)
      .maybeSingle();

    if (error || !adminRecord || !adminRecord.is_active) {
      return null;
    }

    return {
      name: adminRecord.name || (adminRecord.email ? adminRecord.email.split('@')[0] : 'Administrator'),
      email: adminRecord.email,
      role: adminRecord.role || 'admin'
    };
  } catch (err: any) {
    console.error('[AdminUserService] Unexpected error during role verification:', err);
    return null;
  }
}

export interface AdminUsersListResult {
  users: AdminUserRecord[];
  error?: string;
}

/**
 * Get all configured admin users (Super Admin only).
 * Returns an empty list with an error message on failure (never fabricates fallback rows).
 */
export async function getAdminUsersList(): Promise<AdminUsersListResult> {
  if (!isSupabaseConfigured()) {
    return { users: [], error: 'Supabase is not configured.' };
  }

  try {
    const { data, error } = await supabase
      .from('admin_users')
      .select('id, email, role, name, is_active, created_at, updated_at')
      .order('created_at', { ascending: false });

    if (error || !data) {
      const msg = error?.message || 'Failed to load admin users list.';
      console.warn('[AdminUserService] Failed to list admin users:', msg);
      return { users: [], error: msg };
    }

    return {
      users: data.map((d: any) => ({
        id: d.id,
        email: d.email,
        role: (d.role as AdminRole) || 'admin',
        name: d.name || '',
        isActive: Boolean(d.is_active),
        createdAt: d.created_at,
        updatedAt: d.updated_at
      }))
    };
  } catch (err: any) {
    const msg = err?.message || 'Unexpected error while loading admin users.';
    console.error('[AdminUserService] Exception fetching admin users:', err);
    return { users: [], error: msg };
  }
}

/**
 * Update an admin's role or active status
 */
export async function updateAdminUserStatus(
  userId: string,
  role: AdminRole,
  isActive: boolean
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase is not configured.' };
  }

  try {
    const { error } = await supabase
      .from('admin_users')
      .update({
        role,
        is_active: isActive,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to update admin role' };
  }
}

/**
 * Remove an admin user's access
 */
export async function removeAdminUser(userId: string): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: false, error: 'Supabase is not configured.' };
  }

  try {
    const { error } = await supabase
      .from('admin_users')
      .delete()
      .eq('id', userId);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to remove admin' };
  }
}
