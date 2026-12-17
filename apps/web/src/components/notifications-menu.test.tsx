import type { ComponentProps, ReactNode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NotificationsMenu } from "./notifications-menu";
import { notificationsApi } from "@/lib/api";
import { createRealtimeSocket } from "@/lib/realtime";
import type {
  Notification,
  NotificationListResult,
  NotificationType,
} from "@/lib/types";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    href,
    children,
    ...props
  }: ComponentProps<"a"> & { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

jest.mock("@/lib/api", () => ({
  notificationsApi: {
    list: jest.fn(),
    markRead: jest.fn(),
    markAllRead: jest.fn(),
  },
}));

jest.mock("@/lib/realtime", () => ({
  createRealtimeSocket: jest.fn(),
}));

const mockedApi = notificationsApi as jest.Mocked<typeof notificationsApi>;
const mockedCreateSocket = createRealtimeSocket as jest.Mock;

type Handler = (payload: { notification: Notification }) => void;

let handlers: Map<string, Handler>;
let socket: {
  on: jest.Mock;
  connect: jest.Mock;
  removeAllListeners: jest.Mock;
  disconnect: jest.Mock;
};

function notification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: "notification-1",
    userId: "user-1",
    actorId: "actor-1",
    workspaceId: "workspace-1",
    projectId: "project-1",
    issueId: "issue-1",
    type: "ISSUE_ASSIGNED",
    metadata: {},
    readAt: null,
    createdAt: "2026-12-12T12:00:00.000Z",
    actor: { id: "actor-1", email: "owner@example.com" },
    issue: { id: "issue-1", number: 1, title: "Fix login" },
    ...overrides,
  };
}

function listResult(
  items: Notification[],
  overrides: Partial<NotificationListResult> = {},
): NotificationListResult {
  return {
    items,
    total: items.length,
    unreadCount: items.filter((item) => !item.readAt).length,
    take: 10,
    skip: 0,
    ...overrides,
  };
}

beforeEach(() => {
  handlers = new Map();
  socket = {
    on: jest.fn((event: string, handler: Handler) => {
      handlers.set(event, handler);
    }),
    connect: jest.fn(),
    removeAllListeners: jest.fn(),
    disconnect: jest.fn(),
  };

  mockedCreateSocket.mockReturnValue(socket);
  mockedApi.list.mockReset();
  mockedApi.markRead.mockReset();
  mockedApi.markAllRead.mockReset();
  mockedApi.list.mockResolvedValue(listResult([]));
});

describe("NotificationsMenu", () => {
  it("loads notifications and shows the unread count", async () => {
    mockedApi.list.mockResolvedValue(listResult([notification()]));

    render(<NotificationsMenu />);

    const button = await screen.findByRole("button", { name: "Notifications" });
    await waitFor(() =>
      expect(button).toHaveTextContent("Notifications (1)"),
    );
    expect(mockedApi.list).toHaveBeenCalledWith({ take: 10 });
    expect(socket.connect).toHaveBeenCalled();
  });

  it("shows an empty state", async () => {
    const browser = userEvent.setup();

    render(<NotificationsMenu />);
    await browser.click(screen.getByRole("button", { name: "Notifications" }));

    expect(await screen.findByText("No notifications yet.")).toBeInTheDocument();
  });

  it("shows a load error inside the menu", async () => {
    const browser = userEvent.setup();
    mockedApi.list.mockRejectedValue(new Error("Failed to reach API"));

    render(<NotificationsMenu />);
    await browser.click(screen.getByRole("button", { name: "Notifications" }));

    expect(await screen.findByText("Failed to reach API")).toBeInTheDocument();
  });

  it("renders a label for each notification type", async () => {
    const browser = userEvent.setup();
    mockedApi.list.mockResolvedValue(
      listResult([
        notification(),
        notification({
          id: "notification-2",
          type: "ISSUE_STATUS_CHANGED",
          metadata: { from: "BACKLOG", to: "DONE" },
        }),
        notification({ id: "notification-3", type: "COMMENT_CREATED" }),
        notification({
          id: "notification-4",
          type: "MENTION" as NotificationType,
        }),
      ]),
    );

    render(<NotificationsMenu />);
    const button = await screen.findByRole("button", { name: "Notifications" });
    await waitFor(() =>
      expect(button).toHaveTextContent("Notifications (4)"),
    );
    await browser.click(button);

    expect(
      await screen.findByText("owner@example.com assigned you to #1 Fix login"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "owner@example.com changed #1 Fix login from BACKLOG to DONE",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("owner@example.com commented on #1 Fix login"),
    ).toBeInTheDocument();
    expect(screen.getByText("Update on #1 Fix login")).toBeInTheDocument();
    expect(screen.getAllByText(/· unread/)).toHaveLength(4);
  });

  it("marks a single notification as read when it is opened", async () => {
    const browser = userEvent.setup();
    const item = notification();
    mockedApi.list.mockResolvedValue(listResult([item]));
    mockedApi.markRead.mockResolvedValue({
      ...item,
      readAt: "2026-12-12T13:00:00.000Z",
    });

    render(<NotificationsMenu />);
    const button = await screen.findByRole("button", { name: "Notifications" });
    await waitFor(() =>
      expect(button).toHaveTextContent("Notifications (1)"),
    );
    await browser.click(button);

    const link = await screen.findByRole("link", {
      name: /assigned you to #1 Fix login/,
    });
    expect(link).toHaveAttribute(
      "href",
      "/workspaces/workspace-1/projects/project-1/issues/issue-1",
    );
    link.addEventListener("click", (event) => event.preventDefault());
    await browser.click(link);

    await waitFor(() =>
      expect(mockedApi.markRead).toHaveBeenCalledWith("notification-1"),
    );
    expect(screen.queryByText("No notifications yet.")).not.toBeInTheDocument();
  });

  it("marks all notifications as read", async () => {
    const browser = userEvent.setup();
    mockedApi.list.mockResolvedValue(
      listResult([
        notification(),
        notification({ id: "notification-2", type: "COMMENT_CREATED" }),
      ]),
    );
    mockedApi.markAllRead.mockResolvedValue({ updated: 2 });

    render(<NotificationsMenu />);
    const button = await screen.findByRole("button", { name: "Notifications" });
    await waitFor(() =>
      expect(button).toHaveTextContent("Notifications (2)"),
    );
    await browser.click(button);
    await browser.click(screen.getByRole("button", { name: "Mark all read" }));

    await waitFor(() => expect(mockedApi.markAllRead).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.queryAllByText(/· unread/)).toHaveLength(0),
    );
    expect(
      screen.getByRole("button", { name: "Notifications" }),
    ).toBeInTheDocument();
  });

  it("prepends notifications pushed over the socket", async () => {
    mockedApi.list.mockResolvedValue(listResult([notification()]));

    render(<NotificationsMenu />);
    const button = await screen.findByRole("button", { name: "Notifications" });
    await waitFor(() =>
      expect(button).toHaveTextContent("Notifications (1)"),
    );

    act(() => {
      handlers.get("notification:created")?.({
        notification: notification({
          id: "notification-2",
          type: "COMMENT_CREATED",
        }),
      });
    });

    expect(button).toHaveTextContent("Notifications (2)");
  });

  it("refreshes the list on demand", async () => {
    const browser = userEvent.setup();

    render(<NotificationsMenu />);
    await browser.click(screen.getByRole("button", { name: "Notifications" }));
    await screen.findByText("No notifications yet.");

    mockedApi.list.mockResolvedValue(listResult([notification()]));
    await browser.click(screen.getByRole("button", { name: "Refresh" }));

    expect(
      await screen.findByText("owner@example.com assigned you to #1 Fix login"),
    ).toBeInTheDocument();
  });

  it("cleans up the socket when unmounted", () => {
    const { unmount } = render(<NotificationsMenu />);

    unmount();

    expect(socket.removeAllListeners).toHaveBeenCalled();
    expect(socket.disconnect).toHaveBeenCalled();
  });
});
