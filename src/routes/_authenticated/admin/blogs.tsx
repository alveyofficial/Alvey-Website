import { createFileRoute } from "@tanstack/react-router";
import ReactMarkdown from "react-markdown";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Plus,
  Pencil,
  Trash2,
  Save,
  Star,
  Bold,
  Italic,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Link as LinkIcon,
  ImagePlus,
} from "lucide-react";
import { auth } from "@/integrations/firebase/client"
import { PageHeader, EmptyState } from "@/components/portal-shared";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { firebase } from "@/integrations/firebase/client";
import { DataStore, type BlogPost } from "@/lib/data-store";

export const Route = createFileRoute("/_authenticated/admin/blogs")({
  component: AdminBlogs,
});

const CATEGORIES = [
  "Students",
  "Tutors",
  "Study Tips",
  "IGCSE",
  "A-Levels",
  "University Education",
];

function AdminBlogs() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [saving, setSaving] = useState(false);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [form, setForm] = useState({
    title: "",
    slug: "",
    content: "",
    image: "",
    category: "Students",
    readTime: "5 min read",
    status: "draft" as "draft" | "scheduled" | "published",
    scheduledAt: "",
    isFeatured: false,
  });

  useEffect(() => {
    loadPosts();
  }, []);

  const loadPosts = async () => {
    setLoading(true);

    try {
      const data = await DataStore.getBlogPosts();

      setPosts(
        [...data].sort((a, b) => {
          const dateA = new Date(a.$createdAt || 0).getTime();
          const dateB = new Date(b.$createdAt || 0).getTime();
          return dateB - dateA;
        }),
      );
    } catch (error) {
      console.error("Failed to load blog posts:", error);
      toast.error("Failed to load blog posts");
    } finally {
      setLoading(false);
    }
  };

  const openEditor = (post?: BlogPost) => {
    if (post) {
      setEditing(post);

      setForm({
        title: post.title || "",
        slug: post.slug || "",
        content: post.content || "",
        image: post.image || "",
        category: post.category || "Students",
        readTime: post.readTime || "5 min read",
        status: post.status || "draft",
        scheduledAt: post.scheduledAt || "",
        isFeatured: post.isFeatured || false,
      });
    } else {
      setEditing(null);

      setForm({
        title: "",
        slug: "",
        content: "",
        image: "",
        category: "Students",
        readTime: "5 min read",
        status: "draft",
        scheduledAt: "",
        isFeatured: false,
      });
    }

    setShowEditor(true);
  };
  const insertMarkdown = (before: string, after = before) => {
    const textarea = contentRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = form.content.slice(start, end);
    const replacement = selected || "text";
    const updated =
      form.content.slice(0, start) +
      before +
      replacement +
      after +
      form.content.slice(end);

    setForm((current) => ({ ...current, content: updated }));

    requestAnimationFrame(() => {
      textarea.focus();
      const selectionStart = start + before.length;
      const selectionEnd = selectionStart + replacement.length;
      textarea.setSelectionRange(selectionStart, selectionEnd);
    });
  };
  const handleSave = async () => {
    if (!form.title.trim()) {
      toast.error("Title is required");
      return;
    }

    if (!form.slug.trim()) {
      toast.error("Slug is required");
      return;
    }

    if (!form.content.trim()) {
      toast.error("Content is required");
      return;
    }

    if (!form.readTime.trim()) {
      toast.error("Read time is required");
      return;
    }

    if (form.status === "scheduled" && !form.scheduledAt) {
      toast.error("Scheduled date and time are required");
      return;
    }

    setSaving(true);

    try {
      const { data } = await firebase.auth.getUser();

      const authorId = data.user?.id;

      if (!authorId) {
        toast.error("You must be logged in");
        return;
      }

      const authorName =
        data.user?.name ||
        data.user?.email ||
        "Alvey Team";

      const postData = {
        title: form.title.trim(),
        slug: form.slug.trim().replace(/^\/+|\/+$/g, ""),
        content: form.content,
        ...(form.image.trim() && { image: form.image.trim() }),
        category: form.category,
        readTime: form.readTime.trim(),
        status: form.status,
        ...(form.status === "scheduled" && {
          scheduledAt: new Date(form.scheduledAt).toISOString(),
        }),
        ...(form.status === "published" && {
          publishedAt: editing?.publishedAt || new Date().toISOString(),
        }),
        authorId,
        authorName,
        isFeatured: form.isFeatured,
      };

      if (editing?.$id) {
        await DataStore.updateBlogPost(editing.$id, postData);
        toast.success("Blog post updated");
      } else {
        await DataStore.createBlogPost(postData);
        toast.success("Blog post created");
      }

      setShowEditor(false);
      await loadPosts();
    } catch (error) {
      console.error("Failed to save blog post:", error);
      toast.error("Failed to save blog post");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (post: BlogPost) => {
    if (!post.$id) return;

    const confirmed = window.confirm(
      `Delete "${post.title}"? This cannot be undone bro`,
    );

    if (!confirmed) return;

    try {
      await DataStore.deleteBlogPost(post.$id);
      toast.success("Blog post deleted");
      await loadPosts();
    } catch (error) {
      console.error("Failed to delete blog post:", error);
      toast.error("Failed to delete blog post");
    }
  };

  return (
    <div>
      <PageHeader
        title="Blog Posts"
        description="Create and manage Alvey blog articles."
        action={
          <Button className="gap-2" onClick={() => openEditor()}>
            <Plus className="h-4 w-4" />
            New Blog Post
          </Button>
        }
      />

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No Blog Posts"
          description="Create your first blog post to publish it on the Alvey website."
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {posts.map((post) => (
            <Card key={post.$id}>
              <CardContent className="p-5 space-y-4">
                {post.image && (
                  <div className="aspect-video rounded-lg overflow-hidden bg-muted">
                    <img
                      src={post.image}
                      alt={post.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold line-clamp-2">
                      {post.title}
                    </h3>

                    <p className="text-xs text-muted-foreground font-mono mt-1 truncate">
                      /blogs/{post.slug}
                    </p>
                  </div>

                  {post.isFeatured && (
                    <Star className="h-4 w-4 shrink-0 text-amber-500 fill-amber-500" />
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-muted">
                    {post.category}
                  </span>

                  <span
                    className={`text-xs font-medium px-2.5 py-1 rounded-full ${post.status === "published"
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                      : post.status === "scheduled"
                        ? "bg-blue-100 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400"
                        : "bg-amber-100 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400"
                      }`}
                  >
                    {post.status}
                  </span>
                </div>

                <div className="text-xs text-muted-foreground space-y-1">
                  <p>
                    By {post.authorName} · {post.readTime}
                  </p>

                  {post.publishedAt && (
                    <p>
                      Published{" "}
                      {new Date(post.publishedAt).toLocaleDateString()}
                    </p>
                  )}

                  {post.scheduledAt && post.status === "scheduled" && (
                    <p>
                      Scheduled{" "}
                      {new Date(post.scheduledAt).toLocaleString()}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => openEditor(post)}
                  >
                    <Pencil className="h-4 w-4" />
                    Edit
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-destructive hover:text-destructive"
                    onClick={() => handleDelete(post)}
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showEditor} onOpenChange={setShowEditor}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Blog Post" : "New Blog Post"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5">
            {/* Title */}
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={form.title}
                onChange={(e) =>
                  setForm({ ...form, title: e.target.value })
                }
                placeholder="Learning should feel..."
              />
            </div>

            {/* Slug */}
            <div className="space-y-2">
              <Label>Slug</Label>
              <Input
                value={form.slug}
                onChange={(e) =>
                  setForm({ ...form, slug: e.target.value })
                }
                placeholder="learning-should-feel..."
              />

              <p className="text-xs text-muted-foreground">
                Your article will be available at /blogs/{form.slug || "..."}
              </p>
            </div>

            {/* Category + Read Time */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category</Label>

                <Select
                  value={form.category}
                  onValueChange={(value) =>
                    setForm({ ...form, category: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    {CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Read Time</Label>

                <Input
                  value={form.readTime}
                  onChange={(e) =>
                    setForm({ ...form, readTime: e.target.value })
                  }
                  placeholder="5 min read"
                />
              </div>
            </div>

            {/* Image */}
            <div className="space-y-3">
              <Label>Featured Image</Label>

              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;

                  if (!file.type.match(/^image\/(jpeg|png|webp|gif)$/)) {
                    toast.error("Choose a JPG, PNG, WEBP, or GIF image.");
                    e.target.value = "";
                    return;
                  }

                  if (file.size > 5 * 1024 * 1024) {
                    toast.error("Image must be smaller than 5 MB.");
                    e.target.value = "";
                    return;
                  }

                  setUploadingImage(true);

                  try {
                    const { data } = await firebase.auth.getUser();
                    const userId = data.user?.id;

                    if (!userId) throw new Error("You must be logged in.");
                    const token = await auth.currentUser?.getIdTokenResult(true);

                    console.log("BLOG UPLOAD AUTH CHECK:", {
                      firebaseUid: auth.currentUser?.uid,
                      pathUserId: userId,
                      adminClaim: token?.claims.admin,
                      roleClaim: token?.claims.role,
                    });
                    const uploaded = await DataStore.uploadBlogImage(
                      file,
                      userId,
                    );

                    setForm((current) => ({
                      ...current,
                      image: uploaded.url,
                    }));

                    toast.success("Image uploaded");
                  } catch (error) {
                    console.error("Blog image upload failed:", error);
                    toast.error("Image upload failed");
                  } finally {
                    setUploadingImage(false);
                    e.target.value = "";
                  }
                }}
              />

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="gap-2"
                  onClick={() => imageInputRef.current?.click()}
                  disabled={uploadingImage}
                >
                  <ImagePlus className="h-4 w-4" />
                  {uploadingImage ? "Uploading..." : "Upload Image"}
                </Button>

                {form.image && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      setForm((current) => ({ ...current, image: "" }))
                    }
                  >
                    Remove Image
                  </Button>
                )}
              </div>

              <Input
                value={form.image}
                onChange={(e) =>
                  setForm({ ...form, image: e.target.value })
                }
                placeholder="Or paste an image URL..."
              />

              {form.image && (
                <img
                  src={form.image}
                  alt="Blog cover preview"
                  className="w-full max-h-56 rounded-lg object-cover border"
                />
              )}
            </div>

            {/* Content */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Label>Article Content</Label>

                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={!showPreview ? "default" : "outline"}
                    onClick={() => setShowPreview(false)}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={showPreview ? "default" : "outline"}
                    onClick={() => setShowPreview(true)}
                  >
                    Preview
                  </Button>
                </div>
              </div>

              {!showPreview ? (
                <>
                  <div className="flex flex-wrap gap-1 rounded-lg border p-2">
                    <Button type="button" size="icon" variant="ghost"
                      title="Bold" onClick={() => insertMarkdown("**")}>
                      <Bold className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost"
                      title="Italic" onClick={() => insertMarkdown("*")}>
                      <Italic className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost"
                      title="Heading" onClick={() => insertMarkdown("## ", "")}>
                      <Heading2 className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost"
                      title="Bullet list" onClick={() => insertMarkdown("- ", "")}>
                      <List className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost"
                      title="Numbered list" onClick={() => insertMarkdown("1. ", "")}>
                      <ListOrdered className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost"
                      title="Quote" onClick={() => insertMarkdown("> ", "")}>
                      <Quote className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost"
                      title="Link" onClick={() => insertMarkdown("[", "](https://example.com)")}>
                      <LinkIcon className="h-4 w-4" />
                    </Button>
                  </div>

                  <Textarea
                    ref={contentRef}
                    value={form.content}
                    onChange={(e) =>
                      setForm({ ...form, content: e.target.value })
                    }
                    rows={16}
                    placeholder="Write your article here..."
                    className="resize-y font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    Select text and use the toolbar to format it. Markdown is
                    supported.
                  </p>
                </>
              ) : (
                <div className="min-h-64 rounded-lg border p-5">
                  {form.content.trim() ? (
                    <div className="max-w-none text-sm leading-7 text-foreground">
                      <ReactMarkdown
                        components={{
                          h1: ({ children }) => (
                            <h1 className="mb-4 mt-6 text-3xl font-bold tracking-tight">{children}</h1>
                          ),
                          h2: ({ children }) => (
                            <h2 className="mb-3 mt-6 text-2xl font-semibold tracking-tight">{children}</h2>
                          ),
                          h3: ({ children }) => (
                            <h3 className="mb-2 mt-5 text-xl font-semibold">{children}</h3>
                          ),
                          p: ({ children }) => (
                            <p className="mb-4">{children}</p>
                          ),
                          ul: ({ children }) => (
                            <ul className="mb-4 list-disc space-y-1 pl-6">{children}</ul>
                          ),
                          ol: ({ children }) => (
                            <ol className="mb-4 list-decimal space-y-1 pl-6">{children}</ol>
                          ),
                          li: ({ children }) => <li className="pl-1">{children}</li>,
                          blockquote: ({ children }) => (
                            <blockquote className="my-4 border-l-4 border-primary/50 pl-4 italic text-muted-foreground">
                              {children}
                            </blockquote>
                          ),
                          a: ({ href, children }) => (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary underline underline-offset-4"
                            >
                              {children}
                            </a>
                          ),
                        }}
                      >
                        {form.content}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Your article preview will appear here.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Status */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Status</Label>

                <Select
                  value={form.status}
                  onValueChange={(value) =>
                    setForm({
                      ...form,
                      status: value as "draft" | "scheduled" | "published",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {form.status === "scheduled" && (
                <div className="space-y-2">
                  <Label>Schedule Date & Time</Label>

                  <Input
                    type="datetime-local"
                    value={form.scheduledAt}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        scheduledAt: e.target.value,
                      })
                    }
                  />
                </div>
              )}
            </div>

            {/* Featured */}
            <label className="flex items-center gap-3 rounded-lg border p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) =>
                  setForm({
                    ...form,
                    isFeatured: e.target.checked,
                  })
                }
                className="h-4 w-4"
              />

              <div>
                <p className="font-medium text-sm">
                  Featured article
                </p>

                <p className="text-xs text-muted-foreground">
                  Show this article as the featured post on the blog page.
                </p>
              </div>
            </label>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowEditor(false)}
              disabled={saving}
            >
              Cancel
            </Button>

            <Button
              onClick={handleSave}
              disabled={saving}
              className="gap-2"
            >
              <Save className="h-4 w-4" />
              {saving
                ? "Saving..."
                : editing
                  ? "Update Post"
                  : "Save Post"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}