# Security
- Camera frames are processed on-device only. No frame or video upload endpoint may exist (NFR-03).
- Passwords hashed with Argon2; JWT over HTTPS; every admin route checks the role (NFR-04).
- Report vulnerabilities privately to the team lead.
