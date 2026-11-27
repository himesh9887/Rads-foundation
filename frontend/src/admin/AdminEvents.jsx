import CollectionManager from "./components/CollectionManager";
const seed = [{ id: "event_1", title: "Community health camp", date: "12 Dec 2026", location: "Kolhapur", status: "Published" }, { id: "event_2", title: "Learning materials drive", date: "20 Dec 2026", location: "Panhala", status: "Draft" }];
export default function AdminEvents() { return <CollectionManager title="Events" name="events" description="Event records are frontend previews and do not modify the public events page." fields={["title", "date", "location"]} seed={seed} />; }
