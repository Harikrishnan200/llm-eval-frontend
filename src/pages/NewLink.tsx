import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { Button } from "../components/ui/button";
export function NewLink() {
  return (
    <Button asChild>
      <Link to="/new">
        <Plus size={16} />
        New evaluation
      </Link>
    </Button>
  );
}
