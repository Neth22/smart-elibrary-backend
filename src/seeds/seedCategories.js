import mongoose from "mongoose";
import Category from "../models/category.js";

const seedCategories = async () => {
  const categories = [
    { categoryName: "Fiction", description: "Imaginative works of literature" },
    { categoryName: "Non-Fiction", description: "Factual and informative books" },
    { categoryName: "Mystery & Thriller", description: "Suspenseful and intriguing stories" },
    { categoryName: "Romance", description: "Stories focused on love and relationships" },
    { categoryName: "Science Fiction & Fantasy", description: "Futuristic and magical worlds" },
    { categoryName: "Biography & Autobiography", description: "Life stories of real people" },
    { categoryName: "History", description: "Books about past events and civilizations" },
    { categoryName: "Self-Help & Personal Development", description: "Books for personal growth and improvement" },
    { categoryName: "Business & Economics", description: "Books about commerce, finance, and economics" },
    { categoryName: "Health & Wellness", description: "Books about physical and mental health" },
    { categoryName: "Science & Technology", description: "Books about scientific discoveries and technology" },
    { categoryName: "Religion & Spirituality", description: "Books about faith and spiritual practices" },
    { categoryName: "Travel", description: "Books about places, cultures, and travel experiences" },
    { categoryName: "Cooking & Food", description: "Recipes and food-related content" },
    { categoryName: "Art & Design", description: "Books about visual arts and design" },
    { categoryName: "Poetry", description: "Collections of poems and verse" },
    { categoryName: "Drama", description: "Plays and theatrical works" },
    { categoryName: "Children's Books", description: "Books designed for children" },
    { categoryName: "Young Adult", description: "Books targeted at teenage readers" },
    { categoryName: "Educational & Academic", description: "Textbooks and academic materials" },
    { categoryName: "Philosophy", description: "Books exploring philosophical ideas" },
    { categoryName: "Psychology", description: "Books about the human mind and behavior" },
    { categoryName: "Politics & Social Issues", description: "Books about politics and social topics" }
  ];

  try {
    // Clear existing categories
    await Category.deleteMany({});
    
    // Insert new categories
    await Category.insertMany(categories);
    
    console.log("Categories seeded successfully!");
  } catch (error) {
    console.error("Error seeding categories:", error);
  }
};

export default seedCategories;