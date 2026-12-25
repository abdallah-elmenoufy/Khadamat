export type Job = { id: string; name: string; words: string[]; min_neighbours: number; sensitive: boolean };

export type Person = {
  id: string;
  name: string;
  phone: string;
  landmark: string;
  hours: string;
  comes_home: boolean;
  status: "pending" | "listed" | "hidden" | "removed";
  created_at: string;
  job_ids: string[];
  neighbours: number;
  uses: number;
  again: number;
  not_again: number;
  last_at: string | null;
};

export type Member = {
  id: string;
  group_id: string;
  user_id: string | null;
  name: string;
  building: string;
  role: "member" | "admin";
  status: "pending" | "approved" | "removed";
  is_owner: boolean;
  created_at: string;
};
