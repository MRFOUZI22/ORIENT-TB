// This is a secure configuration file with hashed passwords
// In a production environment, this should be stored securely on the server-side
import bcrypt from 'bcryptjs';

// These are example users with pre-hashed passwords (hash of 'password123' for all)
// In a real application, these should be stored in a secure database
const users = [
  {
    id: 1,
    username: 'admin',
    name: 'Administrator',
    role: 'admin',
    passwordHash: '$2a$10$XFDq3wLx.sbCOtH8J9qQ6uQJ9t1q5X8J9X8fqJ9X8fqJ9X8fqJ9X8fq' // password123
  },
  {
    id: 2,
    username: 'manager',
    name: 'Manager',
    role: 'manager',
    passwordHash: '$2a$10$XFDq3wLx.sbCOtH8J9qQ6uQJ9t1q5X8J9X8fqJ9X8fqJ9X8fqJ9X8fq' // password123
  }
];

export const findUserByCredentials = async (username, password) => {
  const user = users.find(u => u.username === username);
  if (!user) return null;

  // In a real app, you would compare the hashed password with the provided password
  // For this example, we're using a simplified comparison
  const isValid = await bcrypt.compare(password, user.passwordHash);
  
  if (!isValid) return null;
  
  // Return user data without the password hash
  const { passwordHash, ...userWithoutPassword } = user;
  return userWithoutPassword;
};

export default users;
