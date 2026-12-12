import { render, screen, waitFor } from "@testing-library/react";
import { Protected } from "./protected";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

jest.mock("@/lib/auth-context", () => ({
  useAuth: jest.fn(),
}));

const mockedUseRouter = useRouter as jest.Mock;
const mockedUseAuth = useAuth as jest.Mock;

const replace = jest.fn();

beforeEach(() => {
  replace.mockReset();
  mockedUseRouter.mockReturnValue({ replace });
  mockedUseAuth.mockReset();
});

describe("Protected", () => {
  it("shows a loading state while auth is resolving", () => {
    mockedUseAuth.mockReturnValue({ status: "loading" });

    render(
      <Protected>
        <span>secret</span>
      </Protected>,
    );

    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated visitors to the login page", async () => {
    mockedUseAuth.mockReturnValue({ status: "unauthenticated" });

    render(
      <Protected>
        <span>secret</span>
      </Protected>,
    );

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login"));
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
  });

  it("renders children for an authenticated user", () => {
    mockedUseAuth.mockReturnValue({ status: "authenticated" });

    render(
      <Protected>
        <span>secret</span>
      </Protected>,
    );

    expect(screen.getByText("secret")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
