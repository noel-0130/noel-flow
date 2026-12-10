"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorText,
  Input,
  Label,
  Modal,
  Select,
  Spinner,
} from "@/components/ui";
import { ApiError, workspacesApi } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatDate } from "@/lib/format";
import { roleTones } from "@/lib/roles";
import type {
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from "@/lib/types";

export default function WorkspaceMembersPage() {
  const params = useParams<{ workspaceId: string }>();
  const workspaceId = params.workspaceId;
  const { user } = useAuth();

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [role, setRole] = useState<WorkspaceRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [addEmail, setAddEmail] = useState("");
  const [addRole, setAddRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [removeTarget, setRemoveTarget] = useState<WorkspaceMember | null>(
    null,
  );
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    Promise.all([
      workspacesApi.get(workspaceId),
      workspacesApi.listMembers(workspaceId),
      workspacesApi.list(),
    ])
      .then(([workspaceData, memberList, allWorkspaces]) => {
        if (!active) return;
        setWorkspace(workspaceData);
        setMembers(memberList);
        setRole(
          allWorkspaces.find((item) => item.id === workspaceId)?.role ?? null,
        );
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof ApiError ? err.message : "Failed to load members",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workspaceId, reloadKey]);

  const canManage = role === "OWNER" || role === "ADMIN";
  const canAssignAdmin = role === "OWNER";

  function canChangeRole(member: WorkspaceMember): boolean {
    return role === "OWNER" && member.role !== "OWNER";
  }

  function canRemove(member: WorkspaceMember): boolean {
    if (member.role === "OWNER") return false;
    if (role === "OWNER") return true;
    return role === "ADMIN" && member.role === "MEMBER";
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = addEmail.trim();

    if (!email) {
      setAddError("Email is required");
      return;
    }

    setAdding(true);
    setAddError(null);

    try {
      const created = await workspacesApi.addMember(workspaceId, {
        email,
        role: canAssignAdmin ? addRole : "MEMBER",
      });
      setMembers((current) => [...current, created]);
      setAddEmail("");
      setAddRole("MEMBER");
    } catch (err) {
      setAddError(
        err instanceof ApiError ? err.message : "Failed to add member",
      );
    } finally {
      setAdding(false);
    }
  }

  async function handleRoleChange(
    member: WorkspaceMember,
    nextRole: "ADMIN" | "MEMBER",
  ) {
    setBusyMemberId(member.id);
    setActionError(null);

    try {
      const updated = await workspacesApi.updateMemberRole(
        workspaceId,
        member.id,
        nextRole,
      );
      setMembers((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Failed to change role",
      );
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRemove() {
    if (!removeTarget) return;

    setRemoving(true);
    setRemoveError(null);

    try {
      await workspacesApi.removeMember(workspaceId, removeTarget.id);
      setMembers((current) =>
        current.filter((item) => item.id !== removeTarget.id),
      );
      setRemoveTarget(null);
    } catch (err) {
      setRemoveError(
        err instanceof ApiError ? err.message : "Failed to remove member",
      );
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link
          href={`/workspaces/${workspaceId}`}
          className="inline-flex items-center text-sm text-zinc-500 transition hover:text-zinc-800"
        >
          Back to workspace
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
        <p className="text-sm text-zinc-600">
          {workspace ? workspace.name : "Workspace"} - {members.length}{" "}
          {members.length === 1 ? "member" : "members"}
        </p>
      </div>

      {loading ? (
        <Spinner label="Loading members..." />
      ) : loadError ? (
        <Card className="flex flex-col items-start gap-3 p-5">
          <ErrorText>{loadError}</ErrorText>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setLoading(true);
              setLoadError(null);
              setReloadKey((value) => value + 1);
            }}
          >
            Try again
          </Button>
        </Card>
      ) : (
        <>
          {canManage ? (
            <Card className="p-5">
              <h2 className="text-sm font-semibold text-zinc-900">Add member</h2>
              <p className="mt-1 text-sm text-zinc-600">
                The person must already have a DevFlow account.
              </p>
              <form
                className="mt-3 flex flex-col gap-2 sm:flex-row"
                onSubmit={handleAdd}
              >
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="member-email">Email</Label>
                  <Input
                    id="member-email"
                    type="email"
                    autoComplete="off"
                    required
                    maxLength={254}
                    placeholder="teammate@example.com"
                    value={addEmail}
                    onChange={(event) => setAddEmail(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:w-36">
                  <Label htmlFor="member-role">Role</Label>
                  <Select
                    id="member-role"
                    className="w-full"
                    value={addRole}
                    disabled={!canAssignAdmin}
                    onChange={(event) =>
                      setAddRole(event.target.value as "ADMIN" | "MEMBER")
                    }
                  >
                    <option value="MEMBER">Member</option>
                    {canAssignAdmin ? (
                      <option value="ADMIN">Admin</option>
                    ) : null}
                  </Select>
                </div>
                <div className="flex items-end">
                  <Button type="submit" disabled={adding}>
                    {adding ? "Adding..." : "Add member"}
                  </Button>
                </div>
              </form>
              {addError ? (
                <div className="mt-2">
                  <ErrorText>{addError}</ErrorText>
                </div>
              ) : null}
            </Card>
          ) : null}

          {actionError ? <ErrorText>{actionError}</ErrorText> : null}

          {members.length === 0 ? (
            <EmptyState title="No members found" />
          ) : (
            <Card>
              <ul className="divide-y divide-zinc-200">
                {members.map((member) => (
                  <li
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-900">
                        {member.user.email}
                        {member.user.id === user?.id ? (
                          <span className="ml-2 text-xs font-normal text-zinc-400">
                            (you)
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-zinc-400">
                        Joined {formatDate(member.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {canChangeRole(member) ? (
                        <Select
                          aria-label={`Role for ${member.user.email}`}
                          className="py-1 text-xs"
                          value={member.role}
                          disabled={busyMemberId === member.id}
                          onChange={(event) => {
                            void handleRoleChange(
                              member,
                              event.target.value as "ADMIN" | "MEMBER",
                            );
                          }}
                        >
                          <option value="MEMBER">Member</option>
                          <option value="ADMIN">Admin</option>
                        </Select>
                      ) : (
                        <Badge tone={roleTones[member.role]}>
                          {member.role}
                        </Badge>
                      )}
                      {canRemove(member) ? (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setRemoveTarget(member);
                            setRemoveError(null);
                          }}
                        >
                          Remove
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      <Modal
        open={removeTarget !== null}
        title="Remove member"
        onClose={() => setRemoveTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoveTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={removing}
              onClick={() => {
                void handleRemove();
              }}
            >
              {removing ? "Removing..." : "Remove member"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-zinc-600">
          Remove{" "}
          <span className="font-medium text-zinc-900">
            {removeTarget?.user.email}
          </span>{" "}
          from this workspace? They will lose access to its projects.
        </p>
        {removeError ? (
          <div className="mt-2">
            <ErrorText>{removeError}</ErrorText>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
