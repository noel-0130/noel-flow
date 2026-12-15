import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProjectDirectory } from "./project-directory";

const portal = {
  id: "p",
  workspaceId: "w",
  name: "Customer Portal",
  key: "WEB",
  description: null,
  createdAt: "2026-12-01",
  updatedAt: "2026-12-01",
  issueCount: 30,
  completedIssueCount: 6,
};
const projects = [
  portal,
  {
    ...portal,
    id: "q",
    name: "Billing",
    key: "PAY",
    issueCount: 0,
    completedIssueCount: 0,
  },
];

it("retains filtered project links and real completion values across views", async () => {
  render(
    <ProjectDirectory
      projects={projects}
      onCreate={jest.fn()}
      onEdit={jest.fn()}
    />,
  );
  expect(
    screen.getByRole("progressbar", { name: "Billing completion" }),
  ).toHaveValue(0);
  await userEvent.type(screen.getByRole("searchbox"), "web");
  await userEvent.click(screen.getByRole("button", { name: "List view" }));
  expect(screen.queryByText("Billing")).toBeNull();
  expect(screen.getByRole("progressbar")).toHaveValue(20);
  expect(screen.getByText("6 of 30 issues done")).toBeVisible();
  expect(screen.getByRole("link", { name: "Issues" })).toHaveAttribute(
    "href",
    "/workspaces/w/projects/p",
  );
});

it("offers editing but omits deletion without management permissions", async () => {
  const edit = jest.fn();
  render(
    <ProjectDirectory projects={[portal]} onCreate={jest.fn()} onEdit={edit} />,
  );
  await userEvent.click(screen.getByLabelText("Actions for Customer Portal"));
  expect(screen.queryByText("Delete project")).toBeNull();
  await userEvent.click(screen.getByText("Edit project"));
  expect(edit).toHaveBeenCalledWith(portal);
});
