// Demo data: npm run seed
require('dotenv').config();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const connectDB = require('./config/db');
const User = require('./models/User');
const Application = require('./models/Application');
const Reminder = require('./models/Reminder');
const Company = require('./models/Company');
const Job = require('./models/Job');
const JobApplication = require('./models/JobApplication');
const Slot = require('./models/Slot');
const Booking = require('./models/Booking');
const Notification = require('./models/Notification');
const recomputeRating = require('./utils/rating');

const at = (d, h, m = 0) => { const x = new Date(Date.now() + d * 86400000); x.setHours(h, m, 0, 0); return x; };
const EMAILS = ['demo@nexthire.ai', 'aarav@nexthire.ai', 'priya@nexthire.ai', 'rohan@nexthire.ai', 'recruiter@nexthire.ai', 'recruiter2@nexthire.ai', 'interviewer@nexthire.ai', 'interviewer2@nexthire.ai', 'interviewer3@nexthire.ai'];

(async () => {
  await connectDB();
  const hash = await bcrypt.hash('demo1234', 12);
  const old = (await User.find({ email: { $in: EMAILS } }).select('_id')).map(u => u._id);
  const oldJobs = (await Job.find({ recruiter: { $in: old } }).select('_id')).map(j => j._id);
  await Promise.all([
    Booking.deleteMany({ $or: [{ student: { $in: old } }, { interviewer: { $in: old } }] }), Slot.deleteMany({ interviewer: { $in: old } }),
    JobApplication.deleteMany({ $or: [{ job: { $in: oldJobs } }, { applicant: { $in: old } }] }), Job.deleteMany({ recruiter: { $in: old } }),
    Company.deleteMany({ owner: { $in: old } }), Application.deleteMany({ user: { $in: old } }), Reminder.deleteMany({ user: { $in: old } }),
    Notification.deleteMany({ user: { $in: old } }), User.deleteMany({ _id: { $in: old } })
  ]);
  const mk = (name, email, role, profile = {}) => User.create({ name, email, password: hash, role, profile });

  // ----- students -----
  const student = await mk('Demo Student', 'demo@nexthire.ai', 'user', { college: 'Chitkara University', degree: 'B.E. Computer Science', gradYear: 2027, skills: ['React', 'Node.js', 'MongoDB', 'JavaScript', 'Git'], about: 'Final-year CSE student interested in full stack development.', github: 'https://github.com/demo', resumeLink: 'https://example.com/resume.pdf' });
  const reviewers = await Promise.all([['Aarav Mehta', 'aarav'], ['Priya Singh', 'priya'], ['Rohan Gupta', 'rohan']].map(([n, e]) => mk(n, `${e}@nexthire.ai`, 'user', { college: 'Chitkara University', degree: 'B.E. CSE', gradYear: 2026, skills: ['Java', 'SQL'] })));

  // ----- recruiters, companies, jobs -----
  const r1 = await mk('Sneha Arora', 'recruiter@nexthire.ai', 'recruiter');
  const r2 = await mk('Vikram Rao', 'recruiter2@nexthire.ai', 'recruiter');
  const c1 = await Company.create({ owner: r1._id, name: 'Nexa Labs', industry: 'Software / SaaS', size: '50-200 employees', website: 'https://example.com', location: 'Bengaluru', about: 'We build analytics tools for fast-growing startups. Small teams, big ownership, lots of mentoring for freshers.' });
  const c2 = await Company.create({ owner: r2._id, name: 'CloudKart', industry: 'E-commerce', size: '1000+ employees', website: 'https://example.com', location: 'Gurugram', about: 'One of the fastest growing online marketplaces in India, serving millions of customers every month.' });
  const jobRows = [
    [r1, c1, 'Frontend Developer Intern', 'Bengaluru', 'Internship', 'Hybrid', '25-30k / month', 'React, JavaScript, Tailwind', 'Build and ship UI features for our SaaS dashboard with a senior mentor. You will work in React, write clean components and collaborate with design.', 25],
    [r2, c2, 'Backend Engineer (Node.js)', 'Gurugram', 'Full-time', 'On-site', '8-12 LPA', 'Node.js, Express, MongoDB, REST', 'Design and maintain REST APIs that power our e-commerce platform. Strong fundamentals in databases and API design required.', 30],
    [r1, c1, 'Full Stack Developer', 'Remote', 'Full-time', 'Remote', '10-14 LPA', 'React, Node.js, MongoDB, Git', 'Own features end to end across our MERN stack. You will review code, write tests and talk to users directly.', 40],
    [r2, c2, 'Data Analyst Intern', 'Remote', 'Internship', 'Remote', '20k / month', 'SQL, Excel, Python', 'Clean datasets, build dashboards and present insights to business stakeholders. Six month remote internship.', 35],
    [r1, c1, 'DevOps Trainee', 'Bengaluru', 'Full-time', 'On-site', '6 LPA', 'Linux, Git, Docker, CI/CD', 'Automate builds, monitor pipelines and support production environments. Freshers welcome.', 20],
    [r2, c2, 'Cyber Security Trainee', 'Chandigarh', 'Full-time', 'On-site', '5-7 LPA', 'Networking, Linux, OWASP', 'Monitor alerts, run vulnerability scans and help respond to security incidents under guidance from our SOC team.', 28]
  ];
  await Job.insertMany(jobRows.map(([rec, co, title, location, type, mode, salary, skills, description, d]) => ({ recruiter: rec._id, companyRef: co._id, company: co.name, title, location, type, mode, salary, description, skills: skills.split(', '), deadline: at(d, 12) })));

  // ----- interviewers (rate = rupees per 30 min) -----
  const ivs = await Promise.all([
    mk('Rohit Verma', 'interviewer@nexthire.ai', 'interviewer', { headline: 'Senior SDE at Amazon', qualification: 'B.Tech CSE, IIT Delhi', currentCompany: 'Amazon', experienceYears: 7, expertise: ['DSA', 'System Design', 'Java'], languages: ['English', 'Hindi'], rate: 400, about: 'I have taken 200+ campus and lateral interviews. I focus on problem solving, clean code and communication, and I give honest, detailed feedback.' }),
    mk('Neha Kapoor', 'interviewer2@nexthire.ai', 'interviewer', { headline: 'HR Business Partner at Infosys', qualification: 'MBA (HR), XLRI', currentCompany: 'Infosys', experienceYears: 9, expertise: ['HR', 'Behavioural', 'Resume review'], languages: ['English', 'Hindi', 'Punjabi'], rate: 250, about: 'I help freshers crack HR rounds: introductions, strengths and weaknesses, salary talks and confidence building.' }),
    mk('Amit Sharma', 'interviewer3@nexthire.ai', 'interviewer', { headline: 'Full Stack Lead at Razorpay', qualification: 'B.Tech IT, NIT Jalandhar', currentCompany: 'Razorpay', experienceYears: 6, expertise: ['React', 'Node.js', 'System Design'], languages: ['English', 'Hindi'], rate: 350, about: 'Practical MERN interviews with live coding and project deep-dives, the way product companies actually hire.' })
  ]);

  const comments = ['Very clear feedback and great tips on how to structure answers.', 'Felt like a real interview. Learned a lot about my weak areas.', 'Patient, friendly and extremely knowledgeable. Highly recommended!'];
  const ratings = [[5, 5, 4], [5, 4, 5], [4, 5, 5]];
  for (const [i, iv] of ivs.entries()) {
    for (const [j, rv] of reviewers.entries()) {
      const price = Math.round((iv.profile.rate * 30) / 30), fee = Math.round(price * 0.1), topic = iv.profile.expertise[0];
      await Booking.create({
        student: rv._id, interviewer: iv._id, start: at(-3 - j * 2, 11), duration: 30, topic, price, fee, earning: price - fee, status: 'completed', completedAt: at(-3 - j * 2, 12),
        roomId: crypto.randomUUID(), paymentRef: 'PAY' + crypto.randomBytes(4).toString('hex').toUpperCase(), paymentMethod: 'UPI',
        feedback: { technical: 4, communication: 4, problemSolving: 5, strengths: 'Good fundamentals and calm approach.', improvements: 'Explain your thought process aloud while solving.', recommendation: 'Hire' },
        review: { rating: ratings[i][j], comment: comments[j], createdAt: at(-2 - j * 2, 9) }
      });
    }
    await recomputeRating(iv._id);
    const durations = [30, 45, 60];
    for (let d = 1; d <= 5; d++) for (const [k, h] of [10, 15, 18].entries()) {
      const duration = durations[(d + k) % 3];
      await Slot.create({ interviewer: iv._id, start: at(d, h), duration, price: Math.round((iv.profile.rate * duration) / 30) });
    }
  }
  // one upcoming session for the demo student with Rohit (so "My sessions" and the video call can be tried straight away)
  const slot = await Slot.findOneAndUpdate({ interviewer: ivs[0]._id, start: at(1, 10) }, { status: 'booked' }, { new: true });
  const fee = Math.round(slot.price * 0.1);
  await Booking.create({ student: student._id, interviewer: ivs[0]._id, slot: slot._id, start: slot.start, duration: slot.duration, topic: 'DSA', note: 'Please focus on arrays and recursion.', price: slot.price, fee, earning: slot.price - fee, roomId: crypto.randomUUID(), paymentRef: 'PAYDEMO0001', paymentMethod: 'UPI' });

  // ----- student's tracker + reminders -----
  const rows = [['Google', 'Software Engineer Intern', 'Interview', '12 LPA', 'Bengaluru', 12], ['Microsoft', 'SDE Intern', 'OA', '10 LPA', 'Hyderabad', 20], ['Amazon', 'SDE-1', 'Applied', '18 LPA', 'Gurugram', 4], ['Tieto', 'Graduate DevOps Analyst', 'Applied', '6 LPA', 'Mohali', 6], ['Infosys', 'Systems Engineer', 'Offer', '4 LPA', 'Chandigarh', 70], ['Adobe', 'Frontend Intern', 'Rejected', '9 LPA', 'Noida', 95], ['Flipkart', 'Backend Developer', 'Interview', '14 LPA', 'Bengaluru', 30], ['Zomato', 'Data Analyst', 'OA', '8 LPA', 'Gurugram', 45], ['TCS', 'Digital Developer', 'Offer', '7 LPA', 'Pune', 120], ['Paytm', 'Android Developer', 'Rejected', '8 LPA', 'Noida', 150]];
  const order = {};
  const apps = await Application.insertMany(rows.map(([company, role, status, salary, location, d]) => ({ user: student._id, company, role, status, salary, location, appliedDate: at(-d, 12), order: (order[status] = (order[status] ?? -1) + 1) })));
  await Reminder.insertMany([
    { user: student._id, application: apps[0]._id, title: 'Google technical round prep', dueDate: at(2, 12) },
    { user: student._id, application: apps[1]._id, title: 'Complete Microsoft online assessment', dueDate: at(5, 12) },
    { user: student._id, title: 'Update resume with latest project', dueDate: at(1, 12) }
  ]);
  await Notification.create({ user: student._id, message: 'Welcome to NextHire AI! Complete your profile to get better job matches.', link: '/profile' });

  console.log(`
  Seeded. All passwords: demo1234
    Student      demo@nexthire.ai
    Recruiter    recruiter@nexthire.ai   (Nexa Labs)   | recruiter2@nexthire.ai (CloudKart)
    Interviewer  interviewer@nexthire.ai (Rohit)        | interviewer2@nexthire.ai (Neha) | interviewer3@nexthire.ai (Amit)
`);
  process.exit(0);
})();
