const express = require('express')
const {open} = require('sqlite')
const sqlite3 = require('sqlite3')
const path = require('path')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')

const app = express()
app.use(express.json())

const dbPath = path.join(__dirname, 'twitterClone.db')
let db = null

const initializeDbAndServer = async () => {
  try {
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database,
    })
    app.listen(3000, () => {
      console.log(`Server Running at http://localhost:3000/`)
    })
  } catch (error) {
    console.log(`DB Error: ${error.message}`)
    process.exit(1)
  }
}
initializeDbAndServer()

// api 1

app.post('/register/', async (req, res) => {
  const {username, password, name, gender} = req.body
  if (password.length < 6) {
    res.status(400)
    res.send('Password is too short')
  } else {
    const hashedPassword = bcrypt.hash(password, 10)
    const checkUserCred = `select * from user where username='${username}'`
    const dbUser = await db.get(checkUserCred)
    if (dbUser === undefined) {
      const createUser = `insert into user(username,password,name,gender)
      values('${username}','${hashedPassword}','${name}','${gender}')`
      await db.run(createUser)
      res.status(200)
      res.send('User created successfully')
    } else {
      res.status(400)
      res.send('User already exists')
    }
  }
})

// api 2

app.post('/login/', async (req, res) => {
  const {username, password} = req.body
  const checkUserCred = `select  * from user where username='${username}'`
  const dbUser = await db.get(checkUserCred)
  if (dbUser === undefined) {
    res.status(400)
    res.send('Invalid user')
  } else {
    const isPasswordMatched = bcrypt.compare(password, dbUser.password)
    if (isPasswordMatched) {
      const payload = {username: username}
      const jwtToken = jwt.sign(payload, 'MY_SECRET_TOKEN')
      res.send(jwtToken)
    } else {
      res.status(400)
      res.send('Invalid password')
    }
  }
})

const authenticateToken=async (req,res,next)=>{
  let jwtToken
  const authHeader=req.headers['authorization']
  if(authHeader!==undefined){
    jwtToken=authHeader.split(' ')[1]
  }
  if(jwtToken===undefined){
    res.status(401)
    res.send('Invalid JWT Token')
  }
  else{
    jwt.verify(jwtToken,'MY_SECRET_TOKEN',async (error,payload)=>{
      if(error){
        res.status(401)
        res.send('Invalid JWT Token')
      }
      else{
        next()
      }
    })
  }
}

// api 3

app.get('/user/tweets/feed/',async (req,res)=>{
  const {username}=req.headers
  const userQuery=`select * from user where username='${username}'`
  const dbUser=await db.get(userQuery)
  const userId=dbUser['user_id']
  const query=`select username,tweet,date_time as dateTime
  from tweet inner join follower on tweet.user_id=follower.following.user_id natural join user
  where follower.follower_user_id=${userId}
  order by dateTime desc
  limit 4`
  const dbResponse=await db.all(query)
  res.send(dbResponse)
})

// api 4
app.get('/user/following/',async (req,res)=>{
  const {username}=req.headers
  const userQuery=`select * from user where username='${username}'`
  const dbUser=await db.get(userQuery)
  const userId=dbUser['user_id']
  const query=`select name from user inner join follower.following_user_id=user_id
  where follower_user_id=${userId}` 
  const dbResponse=await db.all(query)
  res.send(dbResponse)
})

app.get('/user/followers/',async (req,res)=>{
  const {username}=req.headers
  const userQuery=`select * from user where username='${username}'`
  const dbUser=await db.get(userQuery)
  const userId=dbUser['user_id']
  const query=`select name from user inner join follower.follower_user_id=user_id
  where following_user_id=${userId}` 
  const dbResponse=await db.all(query)
  res.send(dbResponse)
})

const isUserFollowing=async (req,res,next)=>{
  const {username}=req.headers
  const userQuery=`select * from user where username='${username}'`
  const dbUser=await db.get(userQuery)
  const userId=dbUser['user_id']
  const query=`select following_user_id from follower where
  where follower_user_id=${userId}` 
  const userFollowingData=await db.all(query)

  const tweetUserIdQuery = `
    SELECT * FROM tweet WHERE tweet_id = ${tweetId}`
  const tweetData = await db.get(tweetUserIdQuery)
  const tweetUserID = tweetData['user_id'] 

  let isTweetUserIdinFollowingUserIds=false
  userFollowingData.forEach(each=>{
    if(each['following_user_id']===tweetUserID){
      isTweetUserIdinFollowingUserIds=true
    }
    if(isTweetUserIdinFollowingUserIds){
      next()
    }
    else{
      res.status(401)
      res.send('Invalid Request')
    }
  })
}