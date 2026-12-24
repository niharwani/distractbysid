import Link from "next/link";
import { PostForm } from "../_components/post-form";
import { createPost } from "../actions";

export default function NewPostPage() {
  return (
    <>
      <header className="admin-topbar">
        <h1>New post</h1>
        <Link href="/admin/blog" className="admin-btn admin-btn-ghost">← Back</Link>
      </header>
      <div className="admin-content">
        <PostForm action={createPost} submitLabel="Create post" />
      </div>
    </>
  );
}
