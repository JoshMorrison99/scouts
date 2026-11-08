import InventoryApp from "@/components/InventoryApp";
import WorkspaceProvider from "@/components/WorkspaceProvider";
export default function Page() {
  return (
    <WorkspaceProvider>
      <InventoryApp />
    </WorkspaceProvider>
  );
}
