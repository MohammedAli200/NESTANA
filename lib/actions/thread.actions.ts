// "use server";

// import { revalidatePath } from "next/cache";

// import { connectToDB } from "../mongoose";

// import User from "../models/user.model";
// import Thread from "../models/thread.model";
// import Community from "../models/community.model";

// export async function fetchPosts(pageNumber = 1, pageSize = 20) {
//   connectToDB();

//   // Calculate the number of posts to skip based on the page number and page size.
//   const skipAmount = (pageNumber - 1) * pageSize;

//   // Create a query to fetch the posts that have no parent (top-level threads) (a thread that is not a comment/reply).
//   const postsQuery = Thread.find({ parentId: { $in: [null, undefined] } })
//     .sort({ createdAt: "desc" })
//     .skip(skipAmount)
//     .limit(pageSize)
//     .populate({
//       path: "author",
//       model: User,
//     })
//     .populate({
//       path: "community",
//       model: Community,
//     })
//     .populate({
//       path: "children", // Populate the children field
//       populate: {
//         path: "author", // Populate the author field within children
//         model: User,
//         select: "_id name parentId image", // Select only _id and username fields of the author
//       },
//     });

//   // Count the total number of top-level posts (threads) i.e., threads that are not comments.
//   const totalPostsCount = await Thread.countDocuments({
//     parentId: { $in: [null, undefined] },
//   }); // Get the total count of posts

//   const posts = await postsQuery.exec();

//   const isNext = totalPostsCount > skipAmount + posts.length;

//   return { posts, isNext };
// }

// interface Params {
//   text: string,
//   author: string,
//   communityId: string | null,
//   path: string,
// }

// export async function createThread({ text, author, communityId, path }: Params
// ) {
//   try {
//     connectToDB();

//     const communityIdObject = await Community.findOne(
//       { id: communityId },
//       { _id: 1 }
//     );

//     const createdThread = await Thread.create({
//       text,
//       author,
//       community: communityIdObject, // Assign communityId if provided, or leave it null for personal account
//     });

//     // Update User model
//     await User.findByIdAndUpdate(author, {
//       $push: { threads: createdThread._id },
//     });

//     if (communityIdObject) {
//       // Update Community model
//       await Community.findByIdAndUpdate(communityIdObject, {
//         $push: { threads: createdThread._id },
//       });
//     }

//     revalidatePath(path);
//   } catch (error: any) {
//     throw new Error(`Failed to create thread: ${error.message}`);
//   }
// }

// async function fetchAllChildThreads(threadId: string): Promise<any[]> {
//   const childThreads = await Thread.find({ parentId: threadId });

//   const descendantThreads = [];
//   for (const childThread of childThreads) {
//     const descendants = await fetchAllChildThreads(childThread._id);
//     descendantThreads.push(childThread, ...descendants);
//   }

//   return descendantThreads;
// }

// export async function deleteThread(id: string, path: string): Promise<void> {
//   try {
//     connectToDB();

//     // Find the thread to be deleted (the main thread)
//     const mainThread = await Thread.findById(id).populate("author community");

//     if (!mainThread) {
//       throw new Error("Thread not found");
//     }

//     // Fetch all child threads and their descendants recursively
//     const descendantThreads = await fetchAllChildThreads(id);

//     // Get all descendant thread IDs including the main thread ID and child thread IDs
//     const descendantThreadIds = [
//       id,
//       ...descendantThreads.map((thread) => thread._id),
//     ];

//     // Extract the authorIds and communityIds to update User and Community models respectively
//     const uniqueAuthorIds = new Set(
//       [
//         ...descendantThreads.map((thread) => thread.author?._id?.toString()), // Use optional chaining to handle possible undefined values
//         mainThread.author?._id?.toString(),
//       ].filter((id) => id !== undefined)
//     );

//     const uniqueCommunityIds = new Set(
//       [
//         ...descendantThreads.map((thread) => thread.community?._id?.toString()), // Use optional chaining to handle possible undefined values
//         mainThread.community?._id?.toString(),
//       ].filter((id) => id !== undefined)
//     );

//     // Recursively delete child threads and their descendants
//     await Thread.deleteMany({ _id: { $in: descendantThreadIds } });

//     // Update User model
//     await User.updateMany(
//       { _id: { $in: Array.from(uniqueAuthorIds) } },
//       { $pull: { threads: { $in: descendantThreadIds } } }
//     );

//     // Update Community model
//     await Community.updateMany(
//       { _id: { $in: Array.from(uniqueCommunityIds) } },
//       { $pull: { threads: { $in: descendantThreadIds } } }
//     );

//     revalidatePath(path);
//   } catch (error: any) {
//     throw new Error(`Failed to delete thread: ${error.message}`);
//   }
// }

// export async function fetchThreadById(threadId: string) {
//   connectToDB();

//   try {
//     const thread = await Thread.findById(threadId)
//       .populate({
//         path: "author",
//         model: User,
//         select: "_id id name image",
//       }) // Populate the author field with _id and username
//       .populate({
//         path: "community",
//         model: Community,
//         select: "_id id name image",
//       }) // Populate the community field with _id and name
//       .populate({
//         path: "children", // Populate the children field
//         populate: [
//           {
//             path: "author", // Populate the author field within children
//             model: User,
//             select: "_id id name parentId image", // Select only _id and username fields of the author
//           },
//           {
//             path: "children", // Populate the children field within children
//             model: Thread, // The model of the nested children (assuming it's the same "Thread" model)
//             populate: {
//               path: "author", // Populate the author field within nested children
//               model: User,
//               select: "_id id name parentId image", // Select only _id and username fields of the author
//             },
//           },
//         ],
//       })
//       .exec();

//     return thread;
//   } catch (err) {
//     console.error("Error while fetching thread:", err);
//     throw new Error("Unable to fetch thread");
//   }
// }

// export async function addCommentToThread(
//   threadId: string,
//   commentText: string,
//   userId: string,
//   path: string
// ) {
//   connectToDB();

//   try {
//     // Find the original thread by its ID
//     const originalThread = await Thread.findById(threadId);

//     if (!originalThread) {
//       throw new Error("Thread not found");
//     }

//     // Create the new comment thread
//     const commentThread = new Thread({
//       text: commentText,
//       author: userId,
//       parentId: threadId, // Set the parentId to the original thread's ID
//     });

//     // Save the comment thread to the database
//     const savedCommentThread = await commentThread.save();

//     // Add the comment thread's ID to the original thread's children array
//     originalThread.children.push(savedCommentThread._id);

//     // Save the updated original thread to the database
//     await originalThread.save();

//     revalidatePath(path);
//   } catch (err) {
//     console.error("Error while adding comment:", err);
//     throw new Error("Unable to add comment");
//   }
// }






// "use server";

// import { revalidatePath } from "next/cache";

// import { connectToDB } from "../mongoose";

// import User from "../models/user.model";
// import Thread from "../models/thread.model";
// import Community from "../models/community.model";

// export async function fetchPosts(pageNumber = 1, pageSize = 20) {
//   connectToDB();

//   // Calculate the number of posts to skip based on the page number and page size.
//   const skipAmount = (pageNumber - 1) * pageSize;

//   // Create a query to fetch the posts that have no parent (top-level threads) (a thread that is not a comment/reply).
//   const postsQuery = Thread.find({ parentId: { $in: [null, undefined] } })
//     .sort({ createdAt: "desc" })
//     .skip(skipAmount)
//     .limit(pageSize)
//     .populate({
//       path: "author",
//       model: User,
//     })
//     .populate({
//       path: "community",
//       model: Community,
//     })
//     .populate({
//       path: "children", // Populate the children field
//       populate: {
//         path: "author", // Populate the author field within children
//         model: User,
//         select: "_id name parentId image", // Select only _id and username fields of the author
//       },
//     });

//   // Count the total number of top-level posts (threads) i.e., threads that are not comments.
//   const totalPostsCount = await Thread.countDocuments({
//     parentId: { $in: [null, undefined] },
//   }); // Get the total count of posts

//   const posts = await postsQuery.exec();

//   const isNext = totalPostsCount > skipAmount + posts.length;

//   return { posts, isNext };
// }

// interface Params {
//   text: string,
//   author: string,
//   communityId: string | null,
//   path: string,
// }

// export async function createThread({ text, author, communityId, path }: Params
// ) {
//   try {
//     connectToDB();

//     const communityIdObject = await Community.findOne(
//       { id: communityId },
//       { _id: 1 }
//     );

//     const createdThread = await Thread.create({
//       text,
//       author,
//       community: communityIdObject, // Assign communityId if provided, or leave it null for personal account
//     });

//     // Update User model
//     await User.findByIdAndUpdate(author, {
//       $push: { threads: createdThread._id },
//     });

//     if (communityIdObject) {
//       // Update Community model
//       await Community.findByIdAndUpdate(communityIdObject, {
//         $push: { threads: createdThread._id },
//       });
//     }

//     revalidatePath(path);
//   } catch (error: any) {
//     throw new Error(`Failed to create thread: ${error.message}`);
//   }
// }



// export async function createThread({ text, author, communityId, path }: Params) {
//   try {
//     await connectToDB();

//     // ✅ Validate inputs
//     if (!text?.trim()) throw new Error("Thread text is required");
//     if (!mongoose.Types.ObjectId.isValid(author)) {
//       throw new Error(`Invalid author ObjectId: ${author}`);
//     }

//     // 🔎 Check optional community
//     let communityDoc = null;
//     if (communityId) {
//       if (!mongoose.Types.ObjectId.isValid(communityId)) {
//         throw new Error(`Invalid community ObjectId: ${communityId}`);
//       }
//       communityDoc = await Community.findById(communityId).select("_id");
//       if (!communityDoc) {
//         throw new Error(`Community not found for id: ${communityId}`);
//       }
//     }

//     // 📝 Create the thread
//     const createdThread = await Thread.create({
//       text,
//       author,
//       community: communityDoc ? communityDoc._id : null,
//     });

//     // 👤 Link to User
//     await User.findByIdAndUpdate(author, {
//       $push: { threads: createdThread._id },
//     });

//     // 🏘️ Link to Community if applicable
//     if (communityDoc) {
//       await Community.findByIdAndUpdate(communityDoc._id, {
//         $push: { threads: createdThread._id },
//       });
//     }

//     // 🔄 Revalidate the page that lists threads
//     await revalidatePath(path);

//     return createdThread;
//   } catch (err: any) {
//     console.error("createThread error details:", err);
//     // ensure we surface the original stack/message
//     throw new Error(`Failed to create thread: ${err?.message || err}`);
//   }
// }
// async function fetchAllChildThreads(threadId: string): Promise<any[]> {
//   const childThreads = await Thread.find({ parentId: threadId });

//   const descendantThreads = [];
//   for (const childThread of childThreads) {
//     const descendants = await fetchAllChildThreads(childThread._id);
//     descendantThreads.push(childThread, ...descendants);
//   }

//   return descendantThreads;
// }

// export async function deleteThread(id: string, path: string): Promise<void> {
//   try {
//     connectToDB();

//     // Find the thread to be deleted (the main thread)
//     const mainThread = await Thread.findById(id).populate("author community");

//     if (!mainThread) {
//       throw new Error("Thread not found");
//     }

//     // Fetch all child threads and their descendants recursively
//     const descendantThreads = await fetchAllChildThreads(id);

//     // Get all descendant thread IDs including the main thread ID and child thread IDs
//     const descendantThreadIds = [
//       id,
//       ...descendantThreads.map((thread) => thread._id),
//     ];

//     // Extract the authorIds and communityIds to update User and Community models respectively
//     const uniqueAuthorIds = new Set(
//       [
//         ...descendantThreads.map((thread) => thread.author?._id?.toString()), // Use optional chaining to handle possible undefined values
//         mainThread.author?._id?.toString(),
//       ].filter((id) => id !== undefined)
//     );

//     const uniqueCommunityIds = new Set(
//       [
//         ...descendantThreads.map((thread) => thread.community?._id?.toString()), // Use optional chaining to handle possible undefined values
//         mainThread.community?._id?.toString(),
//       ].filter((id) => id !== undefined)
//     );

//     // Recursively delete child threads and their descendants
//     await Thread.deleteMany({ _id: { $in: descendantThreadIds } });

//     // Update User model
//     await User.updateMany(
//       { _id: { $in: Array.from(uniqueAuthorIds) } },
//       { $pull: { threads: { $in: descendantThreadIds } } }
//     );

//     // Update Community model
//     await Community.updateMany(
//       { _id: { $in: Array.from(uniqueCommunityIds) } },
//       { $pull: { threads: { $in: descendantThreadIds } } }
//     );

//     revalidatePath(path);
//   } catch (error: any) {
//     throw new Error(`Failed to delete thread: ${error.message}`);
//   }
// }

// export async function fetchThreadById(threadId: string) {
//   connectToDB();

//   try {
//     const thread = await Thread.findById(threadId)
//       .populate({
//         path: "author",
//         model: User,
//         select: "_id id name image",
//       }) // Populate the author field with _id and username
//       .populate({
//         path: "community",
//         model: Community,
//         select: "_id id name image",
//       }) // Populate the community field with _id and name
//       .populate({
//         path: "children", // Populate the children field
//         populate: [
//           {
//             path: "author", // Populate the author field within children
//             model: User,
//             select: "_id id name parentId image", // Select only _id and username fields of the author
//           },
//           {
//             path: "children", // Populate the children field within children
//             model: Thread, // The model of the nested children (assuming it's the same "Thread" model)
//             populate: {
//               path: "author", // Populate the author field within nested children
//               model: User,
//               select: "_id id name parentId image", // Select only _id and username fields of the author
//             },
//           },
//         ],
//       })
//       .exec();

//     return thread;
//   } catch (err) {
//     console.error("Error while fetching thread:", err);
//     throw new Error("Unable to fetch thread");
//   }
// }

// export async function addCommentToThread(
//   threadId: string,
//   commentText: string,
//   userId: string,
//   path: string
// ) {
//   connectToDB();

//   try {
//     // Find the original thread by its ID
//     const originalThread = await Thread.findById(threadId);

//     if (!originalThread) {
//       throw new Error("Thread not found");
//     }

//     // Create the new comment thread
//     const commentThread = new Thread({
//       text: commentText,
//       author: userId,
//       parentId: threadId, // Set the parentId to the original thread's ID
//     });

//     // Save the comment thread to the database
//     const savedCommentThread = await commentThread.save();

//     // Add the comment thread's ID to the original thread's children array
//     originalThread.children.push(savedCommentThread._id);

//     // Save the updated original thread to the database
//     await originalThread.save();

//     revalidatePath(path);
//   } catch (err) {
//     console.error("Error while adding comment:", err);
//     throw new Error("Unable to add comment");
//   }
// }









// lib/actions/thread.actions.ts
// "use server";

// import { revalidatePath } from "next/cache";
// import { connectToDB } from "../mongoose";
// import User from "../models/user.model";
// import Thread from "../models/thread.model";
// import Community from "../models/community.model";

// interface CreateThreadParams {
//   text: string;
//   author: string;              // Mongo _id of User
//   communityId?: string | null; // Accepts Clerk-style id e.g. "org_32PQ0..."
//   path: string;
// }

// export async function createThread({
//   text,
//   author,
//   communityId,
//   path,
// }: CreateThreadParams) {
//   try {
//     await connectToDB();

//     if (!text?.trim()) throw new Error("Thread text is required");

//     const authorDoc = await User.findById(author).select("_id");
//     if (!authorDoc) throw new Error(`No user found for id: ${author}`);

//     // ✅ Look up Community by *custom* id field (not ObjectId)
//     let communityDoc = null;
//     if (communityId) {
//       communityDoc = await Community.findOne({ id: communityId }).select("_id");
//       if (!communityDoc) {
//         throw new Error(`No community found for id: ${communityId}`);
//       }
//     }

//     const createdThread = await Thread.create({
//       text,
//       author: authorDoc._id,
//       community: communityDoc ? communityDoc._id : null,
//     });

//     await User.findByIdAndUpdate(authorDoc._id, {
//       $push: { threads: createdThread._id },
//     });

//     if (communityDoc) {
//       await Community.findByIdAndUpdate(communityDoc._id, {
//         $push: { threads: createdThread._id },
//       });
//     }

//     await revalidatePath(path);
//     return createdThread;
//   } catch (err) {
//     const msg = err instanceof Error ? err.message : String(err);
//     throw new Error(`Failed to create thread: ${msg}`);
//   }
// }





// "use server";

// import { revalidatePath } from "next/cache";

// import { connectToDB } from "../mongoose";

// import User from "../models/user.model";
// import Thread from "../models/thread.model";
// import Community from "../models/community.model";

// export async function fetchPosts(pageNumber = 1, pageSize = 20) {
//   connectToDB();

//   // Calculate the number of posts to skip based on the page number and page size.
//   const skipAmount = (pageNumber - 1) * pageSize;

//   // Create a query to fetch the posts that have no parent (top-level threads) (a thread that is not a comment/reply).
//   const postsQuery = Thread.find({ parentId: { $in: [null, undefined] } })
//     .sort({ createdAt: "desc" })
//     .skip(skipAmount)
//     .limit(pageSize)
//     .populate({
//       path: "author",
//       model: User,
//     })
//     .populate({
//       path: "community",
//       model: Community,
//     })
//     .populate({
//       path: "children", // Populate the children field
//       populate: {
//         path: "author", // Populate the author field within children
//         model: User,
//         select: "_id name parentId image", // Select only _id and username fields of the author
//       },
//     });

//   // Count the total number of top-level posts (threads) i.e., threads that are not comments.
//   const totalPostsCount = await Thread.countDocuments({
//     parentId: { $in: [null, undefined] },
//   }); // Get the total count of posts

//   const posts = await postsQuery.exec();

//   const isNext = totalPostsCount > skipAmount + posts.length;

//   return { posts, isNext };
// }

// interface Params {
//   text: string,
//   author: string,
//   communityId: string | null,
//   path: string,
// }

// export async function createThread({ text, author, communityId, path }: Params
// ) {
//   try {
//     connectToDB();

//     const communityIdObject = await Community.findOne(
//       { id: communityId },
//       { _id: 1 }
//     );

//     const createdThread = await Thread.create({
//       text,
//       author,
//       community: communityIdObject, // Assign communityId if provided, or leave it null for personal account
//     });

//     // Update User model
//     await User.findByIdAndUpdate(author, {
//       $push: { threads: createdThread._id },
//     });

//     if (communityIdObject) {
//       // Update Community model
//       await Community.findByIdAndUpdate(communityIdObject, {
//         $push: { threads: createdThread._id },
//       });
//     }

//     revalidatePath(path);
//   } catch (error: any) {
//     throw new Error(`Failed to create thread: ${error.message}`);
//   }
// }

// async function fetchAllChildThreads(threadId: string): Promise<any[]> {
//   const childThreads = await Thread.find({ parentId: threadId });

//   const descendantThreads = [];
//   for (const childThread of childThreads) {
//     const descendants = await fetchAllChildThreads(childThread._id);
//     descendantThreads.push(childThread, ...descendants);
//   }

//   return descendantThreads;
// }

// export async function deleteThread(id: string, path: string): Promise<void> {
//   try {
//     connectToDB();

//     // Find the thread to be deleted (the main thread)
//     const mainThread = await Thread.findById(id).populate("author community");

//     if (!mainThread) {
//       throw new Error("Thread not found");
//     }

//     // Fetch all child threads and their descendants recursively
//     const descendantThreads = await fetchAllChildThreads(id);

//     // Get all descendant thread IDs including the main thread ID and child thread IDs
//     const descendantThreadIds = [
//       id,
//       ...descendantThreads.map((thread) => thread._id),
//     ];

//     // Extract the authorIds and communityIds to update User and Community models respectively
//     const uniqueAuthorIds = new Set(
//       [
//         ...descendantThreads.map((thread) => thread.author?._id?.toString()), // Use optional chaining to handle possible undefined values
//         mainThread.author?._id?.toString(),
//       ].filter((id) => id !== undefined)
//     );

//     const uniqueCommunityIds = new Set(
//       [
//         ...descendantThreads.map((thread) => thread.community?._id?.toString()), // Use optional chaining to handle possible undefined values
//         mainThread.community?._id?.toString(),
//       ].filter((id) => id !== undefined)
//     );

//     // Recursively delete child threads and their descendants
//     await Thread.deleteMany({ _id: { $in: descendantThreadIds } });

//     // Update User model
//     await User.updateMany(
//       { _id: { $in: Array.from(uniqueAuthorIds) } },
//       { $pull: { threads: { $in: descendantThreadIds } } }
//     );

//     // Update Community model
//     await Community.updateMany(
//       { _id: { $in: Array.from(uniqueCommunityIds) } },
//       { $pull: { threads: { $in: descendantThreadIds } } }
//     );

//     revalidatePath(path);
//   } catch (error: any) {
//     throw new Error(`Failed to delete thread: ${error.message}`);
//   }
// }

// export async function fetchThreadById(threadId: string) {
//   connectToDB();

//   try {
//     const thread = await Thread.findById(threadId)
//       .populate({
//         path: "author",
//         model: User,
//         select: "_id id name image",
//       }) // Populate the author field with _id and username
//       .populate({
//         path: "community",
//         model: Community,
//         select: "_id id name image",
//       }) // Populate the community field with _id and name
//       .populate({
//         path: "children", // Populate the children field
//         populate: [
//           {
//             path: "author", // Populate the author field within children
//             model: User,
//             select: "_id id name parentId image", // Select only _id and username fields of the author
//           },
//           {
//             path: "children", // Populate the children field within children
//             model: Thread, // The model of the nested children (assuming it's the same "Thread" model)
//             populate: {
//               path: "author", // Populate the author field within nested children
//               model: User,
//               select: "_id id name parentId image", // Select only _id and username fields of the author
//             },
//           },
//         ],
//       })
//       .exec();

//     return thread;
//   } catch (err) {
//     console.error("Error while fetching thread:", err);
//     throw new Error("Unable to fetch thread");
//   }
// }

// export async function addCommentToThread(
//   threadId: string,
//   commentText: string,
//   userId: string,
//   path: string
// ) {
//   connectToDB();

//   try {
//     // Find the original thread by its ID
//     const originalThread = await Thread.findById(threadId);

//     if (!originalThread) {
//       throw new Error("Thread not found");
//     }

//     // Create the new comment thread
//     const commentThread = new Thread({
//       text: commentText,
//       author: userId,
//       parentId: threadId, // Set the parentId to the original thread's ID
//     });

//     // Save the comment thread to the database
//     const savedCommentThread = await commentThread.save();

//     // Add the comment thread's ID to the original thread's children array
//     originalThread.children.push(savedCommentThread._id);

//     // Save the updated original thread to the database
//     await originalThread.save();

//     revalidatePath(path);
//   } catch (err) {
//     console.error("Error while adding comment:", err);
//     throw new Error("Unable to add comment");
//   }
// }






"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import mongoose from "mongoose";

import { connectToDB } from "../mongoose";
import User from "../models/user.model";
import Thread from "../models/thread.model";
import Community from "../models/community.model";

/* -------------------------------------------------------------------------- */
/*                               FETCH ALL POSTS                               */
/* -------------------------------------------------------------------------- */
export async function fetchPosts(pageNumber = 1, pageSize = 20) {
  await connectToDB();

  const skip = (pageNumber - 1) * pageSize;

  const postsQuery = Thread.find({ parentId: { $in: [null, undefined] } })
    .sort({ createdAt: "desc" })
    .skip(skip)
    .limit(pageSize)
    .populate({ path: "author", model: User })
    .populate({ path: "community", model: Community })
    .populate({
      path: "children",
      populate: {
        path: "author",
        model: User,
        select: "_id name parentId image",
      },
    });

  const totalCount = await Thread.countDocuments({
    parentId: { $in: [null, undefined] },
  });

  const posts = await postsQuery.exec();
  const isNext = totalCount > skip + posts.length;

  return { posts, isNext };
}

/* -------------------------------------------------------------------------- */
/*                             CREATE NEW THREAD                               */
/* -------------------------------------------------------------------------- */
interface CreateThreadParams {
  text: string;
  author: string;
  communityId?: string | null; // null => personal post
  path?: string;               // path to revalidate
}

export async function createThread({
  text,
  author,
  communityId = null,
  path = "/",
}: CreateThreadParams) {
  await connectToDB();

  // Look up community by _id or custom id field
  let communityDoc: any = null;
  if (communityId) {
    if (mongoose.Types.ObjectId.isValid(communityId)) {
      communityDoc = await Community.findById(communityId).select("_id id");
    }
    if (!communityDoc) {
      communityDoc = await Community.findOne({ id: communityId }).select("_id id");
    }
    if (!communityDoc) throw new Error("Community not found");
  }

  const thread = await Thread.create({
    text,
    author,
    community: communityDoc ? communityDoc._id : null,
  });

  await User.findByIdAndUpdate(author, { $push: { threads: thread._id } });

  if (communityDoc) {
    await Community.findByIdAndUpdate(communityDoc._id, {
      $push: { threads: thread._id },
    });
  }

  revalidatePath(path);

  return {
    threadId: thread._id.toString(),
    communityId: communityDoc ? communityDoc.id || communityDoc._id.toString() : null,
  };
}

/* -------------------------------------------------------------------------- */
/*                    CREATE + REDIRECT (SERVER ACTION)                        */
/* -------------------------------------------------------------------------- */
// Use this in a form action: <form action={createThreadAndRedirect}>…
export async function createThreadAndRedirect(formData: FormData) {
  const text = formData.get("text")?.toString() ?? "";
  const author = formData.get("author")?.toString() ?? "";
  const communityId = formData.get("communityId")?.toString() || null;
  const path = formData.get("path")?.toString() ?? "/";

  if (!text || !author) throw new Error("Missing required fields");

  const { threadId, communityId: resolvedCommunity } = await createThread({
    text,
    author,
    communityId,
    path,
  });

  if (resolvedCommunity) {
    redirect(`/community/${resolvedCommunity}`);
  } else {
    redirect(`/thread/${threadId}`);
  }
}

/* -------------------------------------------------------------------------- */
/*                           DELETE A THREAD TREE                               */
/* -------------------------------------------------------------------------- */
async function fetchAllChildThreads(threadId: string): Promise<any[]> {
  const children = await Thread.find({ parentId: threadId });
  const descendants: any[] = [];
  for (const child of children) {
    const deeper = await fetchAllChildThreads(child._id);
    descendants.push(child, ...deeper);
  }
  return descendants;
}

export async function deleteThread(id: string, path: string) {
  await connectToDB();

  const main = await Thread.findById(id).populate("author community");
  if (!main) throw new Error("Thread not found");

  const descendants = await fetchAllChildThreads(id);
  const allIds = [id, ...descendants.map((t) => t._id)];

  const authorIds = Array.from(
    new Set(
      [main.author?._id?.toString(), ...descendants.map((t) => t.author?._id?.toString())]
        .filter(Boolean)
    )
  );

  const communityIds = Array.from(
    new Set(
      [main.community?._id?.toString(), ...descendants.map((t) => t.community?._id?.toString())]
        .filter(Boolean)
    )
  );

  await Thread.deleteMany({ _id: { $in: allIds } });
  await User.updateMany({ _id: { $in: authorIds } }, { $pull: { threads: { $in: allIds } } });
  await Community.updateMany(
    { _id: { $in: communityIds } },
    { $pull: { threads: { $in: allIds } } }
  );

  revalidatePath(path);
}

/* -------------------------------------------------------------------------- */
/*                         FETCH THREAD BY ID                                   */
/* -------------------------------------------------------------------------- */
export async function fetchThreadById(threadId: string) {
  await connectToDB();

  return Thread.findById(threadId)
    .populate({
      path: "author",
      model: User,
      select: "_id id name image",
    })
    .populate({
      path: "community",
      model: Community,
      select: "_id id name image",
    })
    .populate({
      path: "children",
      populate: [
        {
          path: "author",
          model: User,
          select: "_id id name parentId image",
        },
        {
          path: "children",
          model: Thread,
          populate: {
            path: "author",
            model: User,
            select: "_id id name parentId image",
          },
        },
      ],
    })
    .exec();
}

/* -------------------------------------------------------------------------- */
/*                         ADD COMMENT TO THREAD                                */
/* -------------------------------------------------------------------------- */
export async function addCommentToThread(
  threadId: string,
  commentText: string,
  userId: string,
  path: string
) {
  await connectToDB();

  const parent = await Thread.findById(threadId);
  if (!parent) throw new Error("Thread not found");

  const comment = await Thread.create({
    text: commentText,
    author: userId,
    parentId: threadId,
  });

  parent.children.push(comment._id);
  await parent.save();

  revalidatePath(path);
}