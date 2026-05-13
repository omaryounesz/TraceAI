export type User = {
  id: number;
  email: string;
  created_at: string;
};

export type DebugSession = {
  id: number;
  user_id: number;
  title: string;
  code_snippet: string;
  error_message: string;
  explanation: string;
  fixed_code: string;
  steps: string;
  repo_owner: string | null;
  repo_name: string | null;
  repo_file_path: string | null;
  created_at: string;
  updated_at: string;
};

export type GitHubItem = {
  name: string;
  path: string;
  type: "file" | "dir";
  sha?: string | null;
};
