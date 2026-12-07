// Organisation photos supplied for the public gallery. They are kept in
// /public so that they work on every page without requiring an API upload.
export const galleryCategories = ["All", "Education", "Healthcare", "Food Relief", "Community", "Events", "Team"];

const activity = (id, category, title) => ({
  id: `rads-activity-${String(id).padStart(2, "0")}`,
  category,
  type: "image",
  src: `/media/rads/gallery/rads-activity-${String(id).padStart(2, "0")}.jpeg`,
  title,
  altText: title,
});

export const galleryItems = [
  activity(1, "Events", "Teachers' Day celebration"),
  activity(2, "Team", "RADS team gathering"),
  activity(3, "Education", "Students and educators"),
  activity(4, "Community", "Community meeting"),
  activity(5, "Community", "Community members gathering"),
  activity(6, "Events", "Community recognition event"),
  activity(7, "Community", "Community discussion"),
  activity(8, "Events", "Community activity"),
  activity(9, "Healthcare", "Blood donation drive"),
  activity(10, "Team", "RADS team visit"),
  activity(11, "Healthcare", "Blood donation support"),
  activity(12, "Team", "RADS Foundation identity"),
  activity(13, "Healthcare", "Healthcare volunteers"),
  activity(14, "Food Relief", "Food distribution drive"),
  activity(15, "Food Relief", "Community meal service"),
  activity(16, "Healthcare", "RADS healthcare team"),
  activity(17, "Food Relief", "Food relief volunteers"),
  activity(18, "Food Relief", "Relief distribution team"),
  activity(19, "Healthcare", "Healthcare outreach team"),
  activity(20, "Food Relief", "Meal service in the community"),
  activity(21, "Team", "RADS team member"),
  activity(22, "Food Relief", "Community outreach"),
  activity(23, "Team", "RADS team member"),
  activity(24, "Team", "RADS Foundation leadership"),
  activity(25, "Team", "RADS team member"),
  activity(26, "Team", "RADS team member"),
  activity(27, "Team", "RADS team member"),
  activity(28, "Team", "RADS team member"),
  activity(29, "Team", "RADS team member"),
  activity(30, "Team", "RADS team member"),
];
