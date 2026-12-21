import {publicLab} from '../../shared/lab.js'
import {json} from './utils/auth.js'
export async function onRequestGet({env,request}){
  const data=await publicLab(env.DB,new URL(request.url).searchParams.get('slug'))
  return data?json(data):json({message:'게시글을 찾을 수 없습니다'},404)
}
