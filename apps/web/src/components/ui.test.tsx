import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Badge,
  Button,
  EmptyState,
  ErrorText,
  Input,
  Label,
  Modal,
  Select,
  Spinner,
  Textarea,
  buttonClass,
  cn,
} from "./ui";

describe("cn", () => {
  it("joins truthy values and skips falsy ones", () => {
    expect(cn("base", false, null, undefined, "", "extra")).toBe("base extra");
  });
});

describe("buttonClass", () => {
  it("applies the default variant and size", () => {
    const value = buttonClass();

    expect(value).toContain("bg-indigo-600");
    expect(value).toContain("px-3.5");
  });

  it("applies the requested variant, size, and custom class", () => {
    const value = buttonClass({ variant: "danger", size: "sm", className: "w-full" });

    expect(value).toContain("bg-red-600");
    expect(value).toContain("px-2.5");
    expect(value).toContain("w-full");
  });
});

describe("Button", () => {
  it("defaults to type=button and renders its children", () => {
    render(<Button>Save</Button>);

    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("type", "button");
  });

  it("forwards the type, disabled state, and className", () => {
    render(
      <Button type="submit" disabled className="custom">
        Send
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Send" });
    expect(button).toHaveAttribute("type", "submit");
    expect(button).toBeDisabled();
    expect(button).toHaveClass("custom");
  });
});

describe("form primitives", () => {
  it("links labels to inputs and merges classes", () => {
    render(
      <div>
        <Label htmlFor="email" className="custom-label">
          Email
        </Label>
        <Input id="email" className="custom-input" placeholder="you@example.com" />
      </div>,
    );

    const input = screen.getByLabelText("Email");
    expect(input).toHaveClass("custom-input");
    expect(input).toHaveAttribute("placeholder", "you@example.com");
    expect(screen.getByText("Email")).toHaveClass("custom-label");
  });

  it("renders textareas and selects with merged classes", () => {
    render(
      <div>
        <Textarea aria-label="Description" className="custom-textarea" />
        <Select aria-label="Status" className="custom-select">
          <option value="TODO">Todo</option>
        </Select>
      </div>,
    );

    expect(screen.getByLabelText("Description")).toHaveClass("custom-textarea");
    expect(screen.getByLabelText("Status")).toHaveClass("custom-select");
  });
});

describe("feedback components", () => {
  it("renders badges with the requested tone", () => {
    render(<Badge tone="green">Done</Badge>);

    expect(screen.getByText("Done")).toHaveClass("bg-green-100");
  });

  it("renders error text", () => {
    render(<ErrorText>Something broke</ErrorText>);

    expect(screen.getByText("Something broke")).toHaveClass("text-red-600");
  });

  it("renders a spinner with a default and custom label", () => {
    const { rerender } = render(<Spinner />);
    expect(screen.getByText("Loading...")).toBeInTheDocument();

    rerender(<Spinner label="Fetching issues..." />);
    expect(screen.getByText("Fetching issues...")).toBeInTheDocument();
  });

  it("renders an empty state with an optional description and action", () => {
    render(
      <EmptyState
        title="No issues yet"
        description="Create the first issue."
        action={<Button>New issue</Button>}
      />,
    );

    expect(screen.getByText("No issues yet")).toBeInTheDocument();
    expect(screen.getByText("Create the first issue.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New issue" })).toBeInTheDocument();
  });
});

describe("Modal", () => {
  it("renders nothing while closed", () => {
    const { container } = render(
      <Modal open={false} title="Edit issue" onClose={jest.fn()}>
        Body
      </Modal>,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders an accessible dialog with a footer", () => {
    render(
      <Modal
        open
        title="Edit issue"
        onClose={jest.fn()}
        footer={<Button>Save</Button>}
      >
        Body
      </Modal>,
    );

    expect(
      screen.getByRole("dialog", { name: "Edit issue" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Body")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("closes from the close button and the backdrop", async () => {
    const browser = userEvent.setup();
    const onClose = jest.fn();

    render(
      <Modal open title="Edit issue" onClose={onClose}>
        Body
      </Modal>,
    );

    await browser.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("presentation"));

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("does not close when clicking inside the dialog", () => {
    const onClose = jest.fn();

    render(
      <Modal open title="Edit issue" onClose={onClose}>
        Body
      </Modal>,
    );

    fireEvent.click(screen.getByText("Body"));

    expect(onClose).not.toHaveBeenCalled();
  });
});
