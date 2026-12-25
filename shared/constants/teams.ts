import type { Player, Team } from '../types/index';

type PlayerRow = [name: string, role: Player['role'], batting: number, bowling: number];

const squad = (rows: PlayerRow[]): Player[] =>
  rows.map(([name, role, batting, bowling]) => ({ name, role, batting, bowling }));

export const TEAMS: readonly Team[] = [
  {
    id: 'mum', name: 'Mumbai Mavericks', short: 'MUM', color: '#3B82F6', accent: '#93C5FD', city: 'Mumbai', venue: 'Marine Bay Stadium, Mumbai',
    squad: squad([
      ['Aarav Deshmukh', 'batter', 0.86, 0], ['Rohan Kulkarni', 'batter', 0.82, 0], ['Ishaan Pawar', 'keeper', 0.8, 0],
      ['Vikram Shetty', 'batter', 0.84, 0], ['Kabir Naik', 'all-rounder', 0.72, 0.62], ['Tanmay Rane', 'all-rounder', 0.66, 0.66],
      ['Harsh Gawde', 'all-rounder', 0.52, 0.68], ['Nikhil Sawant', 'bowler', 0.34, 0.78], ['Omkar Jadhav', 'bowler', 0.24, 0.82],
      ['Farhan Qureshi', 'bowler', 0.18, 0.86], ['Yash Bhosale', 'bowler', 0.12, 0.8],
    ]),
  },
  {
    id: 'che', name: 'Chennai Cyclones', short: 'CHE', color: '#FACC15', accent: '#FEF08A', city: 'Chennai', venue: 'Coromandel Ground, Chennai',
    squad: squad([
      ['Karthik Subramani', 'batter', 0.83, 0], ['Arvind Raghavan', 'batter', 0.85, 0], ['Sanjay Murugan', 'batter', 0.8, 0],
      ['Dinesh Selvaraj', 'keeper', 0.82, 0], ['Prakash Iyer', 'all-rounder', 0.7, 0.64], ['Ganesh Pillai', 'all-rounder', 0.64, 0.7],
      ['Vetri Kumaran', 'all-rounder', 0.5, 0.72], ['Bala Natarajan', 'bowler', 0.3, 0.8], ['Suresh Anbu', 'bowler', 0.22, 0.84],
      ['Imran Basha', 'bowler', 0.16, 0.82], ['Lokesh Mani', 'bowler', 0.1, 0.78],
    ]),
  },
  {
    id: 'blr', name: 'Bengaluru Blazers', short: 'BLR', color: '#EF4444', accent: '#FCA5A5', city: 'Bengaluru', venue: 'Garden City Oval, Bengaluru',
    squad: squad([
      ['Nitin Gowda', 'batter', 0.88, 0], ['Abhishek Hegde', 'batter', 0.8, 0], ['Rakesh Bhat', 'batter', 0.84, 0],
      ['Varun Shenoy', 'keeper', 0.78, 0], ['Chetan Reddy', 'all-rounder', 0.74, 0.6], ['Manoj Kamath', 'all-rounder', 0.6, 0.64],
      ['Pradeep Urs', 'all-rounder', 0.48, 0.66], ['Sachin Poojary', 'bowler', 0.32, 0.74], ['Adil Sharieff', 'bowler', 0.2, 0.8],
      ['Kiran Moily', 'bowler', 0.18, 0.78], ['Tejas Rao', 'bowler', 0.1, 0.82],
    ]),
  },
  {
    id: 'del', name: 'Delhi Dynamos', short: 'DEL', color: '#6366F1', accent: '#C7D2FE', city: 'Delhi', venue: 'Yamuna Arena, Delhi',
    squad: squad([
      ['Dhruv Malhotra', 'batter', 0.82, 0], ['Arjun Khanna', 'batter', 0.84, 0], ['Sameer Chawla', 'batter', 0.78, 0],
      ['Raghav Bedi', 'keeper', 0.84, 0], ['Mohit Tanwar', 'all-rounder', 0.7, 0.66], ['Ankit Dahiya', 'all-rounder', 0.62, 0.7],
      ['Gaurav Solanki', 'all-rounder', 0.5, 0.7], ['Deepak Rathi', 'bowler', 0.3, 0.8], ['Zaid Siddiqui', 'bowler', 0.22, 0.84],
      ['Pawan Negi Lal', 'bowler', 0.18, 0.8], ['Lalit Bisht', 'bowler', 0.12, 0.76],
    ]),
  },
  {
    id: 'kol', name: 'Kolkata Comets', short: 'KOL', color: '#A855F7', accent: '#E9D5FF', city: 'Kolkata', venue: 'Hooghly Gardens, Kolkata',
    squad: squad([
      ['Sourav Mukherjee', 'batter', 0.83, 0], ['Anirban Sen', 'batter', 0.8, 0], ['Debjit Ghosh', 'batter', 0.82, 0],
      ['Ritwik Banerjee', 'keeper', 0.8, 0], ['Arnab Chatterjee', 'all-rounder', 0.76, 0.66], ['Subho Dutta', 'all-rounder', 0.64, 0.68],
      ['Kaushik Paul', 'all-rounder', 0.52, 0.72], ['Partha Mondal', 'bowler', 0.28, 0.78], ['Rehan Mallick', 'bowler', 0.24, 0.84],
      ['Bikash Roy', 'bowler', 0.16, 0.8], ['Tapan Halder', 'bowler', 0.1, 0.8],
    ]),
  },
  {
    id: 'hyd', name: 'Hyderabad Hawks', short: 'HYD', color: '#F97316', accent: '#FED7AA', city: 'Hyderabad', venue: 'Charminar Park, Hyderabad',
    squad: squad([
      ['Sai Teja Varma', 'batter', 0.84, 0], ['Akhil Reddy', 'batter', 0.82, 0], ['Rohit Chary', 'batter', 0.78, 0],
      ['Vamsi Krishna', 'keeper', 0.8, 0], ['Naveen Goud', 'all-rounder', 0.7, 0.68], ['Pranav Rao', 'all-rounder', 0.6, 0.7],
      ['Mahesh Yadav', 'all-rounder', 0.48, 0.74], ['Sultan Ahmed', 'bowler', 0.3, 0.84], ['Bharat Naidu', 'bowler', 0.2, 0.82],
      ['Ravi Teja Kolli', 'bowler', 0.16, 0.86], ['Aslam Khan', 'bowler', 0.1, 0.78],
    ]),
  },
  {
    id: 'jai', name: 'Jaipur Jaguars', short: 'JAI', color: '#EC4899', accent: '#FBCFE8', city: 'Jaipur', venue: 'Pink City Stadium, Jaipur',
    squad: squad([
      ['Yuvraj Rathore', 'batter', 0.85, 0], ['Devendra Shekhawat', 'batter', 0.81, 0], ['Lakshya Meena', 'batter', 0.79, 0],
      ['Hemant Choudhary', 'keeper', 0.82, 0], ['Kunal Bairwa', 'all-rounder', 0.68, 0.66], ['Aman Gurjar', 'all-rounder', 0.62, 0.68],
      ['Rajat Saini', 'all-rounder', 0.5, 0.7], ['Mahipal Jat', 'bowler', 0.32, 0.8], ['Irfan Pathania', 'bowler', 0.22, 0.82],
      ['Kuldeep Soni', 'bowler', 0.16, 0.86], ['Nakul Verma', 'bowler', 0.12, 0.76],
    ]),
  },
  {
    id: 'pun', name: 'Punjab Panthers', short: 'PUN', color: '#14B8A6', accent: '#99F6E4', city: 'Mohali', venue: 'Five Rivers Ground, Mohali',
    squad: squad([
      ['Gurpreet Sandhu', 'batter', 0.85, 0], ['Manpreet Gill', 'batter', 0.83, 0], ['Jaskaran Dhillon', 'batter', 0.8, 0],
      ['Simran Brar', 'keeper', 0.79, 0], ['Harman Sidhu', 'all-rounder', 0.74, 0.62], ['Navdeep Grewal', 'all-rounder', 0.64, 0.66],
      ['Prabhjot Mann', 'all-rounder', 0.52, 0.7], ['Arshdeep Bains', 'bowler', 0.3, 0.84], ['Inder Cheema', 'bowler', 0.24, 0.8],
      ['Balraj Kang', 'bowler', 0.16, 0.8], ['Sukhman Virk', 'bowler', 0.12, 0.78],
    ]),
  },
];

const TEAM_BY_ID = new Map(TEAMS.map((team) => [team.id, team]));

export function getTeam(id: string): Team {
  const team = TEAM_BY_ID.get(id);
  if (!team) throw new Error(`Unknown team: ${id}`);
  return team;
}
