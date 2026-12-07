const sanitizeUser = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: user.role ?? null,
  status: user.status,
  team: user.team ? String(user.team) : null,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

module.exports = { sanitizeUser };
