import CollectionManager from "./components/CollectionManager";
const seed = [{ id: "campaign_1", title: "Education access", category: "Education", target: "₹500,000", status: "Published" }, { id: "campaign_2", title: "Rural health camp", category: "Healthcare", target: "₹300,000", status: "Draft" }];
export default function AdminCampaigns() { return <CollectionManager title="Campaigns" name="campaigns" description="Create and manage browser-only campaign previews; published status is not public website publishing." fields={["title", "category", "target"]} seed={seed} />; }
