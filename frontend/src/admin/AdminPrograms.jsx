import CollectionManager from "./components/CollectionManager";
const seed = [{ id: "program_1", name: "Education support", category: "Education", slug: "education-support", status: "Published" }, { id: "program_2", name: "Food relief", category: "Relief", slug: "food-relief", status: "Draft" }];
export default function AdminPrograms() { return <CollectionManager title="Programs" name="programs" description="Manage local program previews independently of the current public website data." fields={["name", "category", "slug"]} seed={seed} />; }
