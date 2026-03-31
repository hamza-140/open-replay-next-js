"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { identifyUser } from "@/lib/openReplay";

// 1. Schema
const schema = z.object({
  name: z.string().min(2, "Name must be at least 2 chars"),
  email: z.string().email("Invalid email"),
});

type FormData = z.infer<typeof schema>;

export default function Page() {
  const [isOpen, setIsOpen] = useState(false);
  const [user, setUser] = useState<FormData | null>(null);

  // 2. Form setup
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  // 3. 🔥 preload data (MOST IMPORTANT PART)
  useEffect(() => {
    if (isOpen) {
      if (user) {
        reset(user); // edit mode
      } else {
        reset({ name: "", email: "" }); // create mode
      }
    }
  }, [isOpen, user, reset]);

  // 4. Submit handler
  const onSubmit = (data: FormData) => {
    setUser(data); // save/update
    void identifyUser({
      id: data.email,
      email: data.email,
      name: data.name,
      metadata: { formMode: user ? "edit" : "create" },
    });
    setIsOpen(false);
  };

  return (
    <div style={{ padding: 40 }}>
      <h1>Modal Form (Create + Edit)</h1>

      {/* Create */}
      <button
        onClick={() => {
          setUser(null);
          setIsOpen(true);
        }}
      >
        Create User
      </button>

      {/* Edit */}
      <button
        onClick={() => {
          setIsOpen(true);
        }}
        style={{ marginLeft: 10 }}
      >
        Edit User
      </button>

      {/* Preview */}
      <pre style={{ marginTop: 20 }}>
        {JSON.stringify(user, null, 2)}
      </pre>

      {/* Modal */}
      {isOpen && (
        <div
          style={{
            marginTop: 20,
            padding: 20,
            border: "1px solid black",
            width: 300,
          }}
        >
          <h3>{user ? "Edit User" : "Create User"}</h3>

          <form onSubmit={handleSubmit(onSubmit)}>
            <div>
              <input placeholder="Name" {...register("name")} />
              <p style={{ color: "red" }}>
                {errors.name?.message}
              </p>
            </div>

            <div>
              <input placeholder="Email" {...register("email")} />
              <p style={{ color: "red" }}>
                {errors.email?.message}
              </p>
            </div>

            <button type="submit">Save</button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              style={{ marginLeft: 10 }}
            >
              Cancel
            </button>
          </form>
        </div>
      )}
    </div>
  );
}