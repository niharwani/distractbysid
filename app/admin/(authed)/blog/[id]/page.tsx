import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { getPostById } from "@/lib/blog/queries";
import { PostForm } from "../_components/post-form";
import { PostHeaderActions } from "./_components/header-actions";
import { updatePost } from "../actions";

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number.parseInt(idStr, 10);
  if (!Number.isFinite(id)) notFound();

  const db = await getDb();
  const post = await getPostById(db, id);
  if (!post) notFound();

  const updateBound = updatePost.bind(null, id);

  return (
    <>
      <header className="admin-topbar">
        <h1>{post.title}</h1>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/admin/blog" className="admin-btn admin-btn-ghost">← Back</Link>
          {post.status === "published" && (
            <Link href={`/blog/${post.slug}`} target="_blank" className="admin-btn">View public</Link>
          )}
          <PostHeaderActions id={id} />
        </div>
      </header>
      <div className="admin-content">
        <PostForm action={updateBound} initial={post} tags={post.tags} submitLabel="Save post" />
      </div>
    </>
  );
}
