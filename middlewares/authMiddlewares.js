const jwt = require('jsonwebtoken');

const verifyToken= (req, res, next)=> {
    const token = req.cookies.jwt;

    if(!token){
        return res.status(401).json({
            message: "Authentication required: no token provided"
        });
    }

    try{
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = {
            id: decoded.id,
            role: decoded.role
        };
        next();
    } catch (error) {
        return res.status(401).json({
            message:"Expired or not Valid token"
        });
    }
};


const verifyAdmin = (req, res, next) => {
    verifyToken(req, res, () => {
        if (req.user.role !== 'admin') {
            return res.status(403).json({
                message: "Access Denied: Not Admin"
            });
        }
        next()
    });
};

module.exports = {
    verifyToken,
    verifyAdmin
}