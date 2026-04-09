export type Day = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';

export interface Agent {
  id: string;
  name: string;
  offDay: Day;
}

export interface Office {
  id: string;
  name: string;
  agents: Agent[];
}

export const DAYS: Day[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const OFFICES_NAMES = [
  'Koramangala',
  'Whitefield',
  'Indiranagar',
  'HSR Layout',
  'Jayanagar',
  'Hebbal',
  'Electronic City'
];

export const INDIAN_NAMES = [
  'Arjun Sharma', 'Priya Patel', 'Rahul Verma', 'Ananya Iyer', 'Vikram Singh',
  'Sneha Reddy', 'Amit Gupta', 'Kavita Rao', 'Rohan Das', 'Meera Nair',
  'Sanjay Kumar', 'Deepa Joshi', 'Aditya Mishra', 'Pooja Choudhury', 'Karan Malhotra',
  'Ishani Bose', 'Varun Saxena', 'Tanvi Kulkarni', 'Abhishek Pandey', 'Riya Sen'
];
